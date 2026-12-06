import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { authMiddleware } from '../utils/auth.js';
import { getDatabase } from '../db/index.js';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { unlink } from 'fs/promises';
import { createWorker } from 'tesseract.js';
import pdfParse from 'pdf-parse';
import { generateEssayCorrection, extractTextFromDocument } from '../services/gemini.js';

const router = express.Router();

// File upload configuration
const UPLOAD_DIR = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Keep Tesseract language data on the persistent volume so OCR does not
// re-download it after every redeploy.
const TESSERACT_CACHE_DIR =
  process.env.TESSERACT_CACHE_DIR ||
  (process.env.DATA_DIR ? join(process.env.DATA_DIR, 'tesseract') : join(process.cwd(), 'tesseract-cache'));
if (!existsSync(TESSERACT_CACHE_DIR)) {
  mkdirSync(TESSERACT_CACHE_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = file.originalname.split('.').pop() || '';
    cb(null, `${randomUUID()}.${ext}`);
  },
});

const fileFilter = (req: express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and PDF are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

router.post('/ocr-preview', authMiddleware, upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'اختر صورة أو ملف PDF أولاً.' });
  }

  try {
    const text = await processOCR(req.file.path, req.file.mimetype);
    if (!text.trim()) {
      return res.status(422).json({ error: 'لم يتم العثور على نص. جرّب صورة أوضح أو اكتب الإجابة يدوياً.' });
    }
    return res.json({ text });
  } catch (error) {
    console.error('OCR preview failed:', error);
    return res.status(422).json({ error: 'تعذر استخراج النص من الملف. اكتب الإجابة يدوياً أو جرّب ملفاً آخر.' });
  } finally {
    await unlink(req.file.path);
  }
});

// Validation schemas
const createAssignmentSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  assignmentType: z.enum(['philosophical_text', 'quotation', 'open_question']),
  assignmentQuestion: z.string().min(10, 'Assignment question must be at least 10 characters'),
  originalText: z.string().optional(), // The philosophical text/quotation
  studentAnswerText: z.string().optional(),
  academicStream: z.string().min(1),
  gradeLevel: z.enum(['TC', '1BAC', '2BAC']).default('2BAC'),
  gradingRubric: z.object({
    understanding: z.number().min(0).max(4).default(4),
    analysis: z.number().min(0).max(5).default(5),
    discussion: z.number().min(0).max(5).default(5),
    synthesis: z.number().min(0).max(3).default(3),
    formal: z.number().min(0).max(3).default(3),
  }).optional(),
  teacherDocuments: z.array(z.string()).optional(),
});

// OCR processing
async function processOCR(filePath: string, mimeType: string): Promise<string> {
  // Gemini vision is far more accurate than Tesseract for Arabic handwriting,
  // and it also handles scanned PDFs. Fall back to local tools if it fails.
  try {
    const { text } = await extractTextFromDocument(filePath, mimeType);
    if (text.trim()) return text;
  } catch (error) {
    console.error('Gemini OCR failed, falling back to local OCR:', error);
  }

  if (mimeType === 'application/pdf') {
    const data = await pdfParse(await import('fs').then(fs => fs.promises.readFile(filePath)));
    return data.text;
  }
  
  // Image OCR with Tesseract
  const worker = await createWorker('ara+fra', 1, { cachePath: TESSERACT_CACHE_DIR }); // Arabic + French
  try {
    const result = await worker.recognize(filePath);
    return result.data.text;
  } finally {
    await worker.terminate();
  }
}

// Create assignment
router.post('/', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    const data = createAssignmentSchema.parse(req.body);
    
    // Validate that either text or file is provided
    if (!data.studentAnswerText && !req.file) {
      return res.status(400).json({ 
        error: 'Either student answer text or file must be provided' 
      });
    }
    
    const assignmentId = randomUUID();
    let filePath: string | null = null;
    let fileType: string | null = null;
    
    const database = await getDatabase();
    
    // Store the uploaded file; OCR runs as part of the async correction job
    // so the HTTP request returns immediately.
    if (req.file) {
      filePath = req.file.path;
      fileType = req.file.mimetype.startsWith('image/') ? 'image' : 'pdf';
    }
    
    // Create the assignment before any row that references it.
    await database.run(`
      INSERT INTO assignments (
        id, user_id, title, assignment_type, assignment_question, original_text,
        student_answer_text, student_answer_file_path, student_answer_file_type,
        ocr_extracted_text, academic_stream, grade_level, status, grading_rubric, teacher_documents
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'pending', ?, ?)
    `, 
      assignmentId,
      req.user!.id,
      data.title || null,
      data.assignmentType,
      data.assignmentQuestion,
      data.originalText || null,
      data.studentAnswerText || null,
      filePath,
      fileType,
      data.academicStream,
      data.gradeLevel,
      data.gradingRubric ? JSON.stringify(data.gradingRubric) : null,
      data.teacherDocuments ? JSON.stringify(data.teacherDocuments) : null
    );

    if (req.file) {
      await database.run(`
        INSERT INTO file_uploads (id, user_id, assignment_id, original_filename, stored_filename, file_path, mime_type, file_size, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'uploaded')
      `, randomUUID(), req.user!.id, assignmentId, req.file.originalname, req.file.filename, filePath, req.file.mimetype, req.file.size);
    }
    
    // Trigger correction processing (async)
    processCorrection(assignmentId).catch(console.error);
    
    res.status(201).json({
      assignment: {
        id: assignmentId,
        status: 'pending',
        message: 'Assignment submitted successfully. Correction is being processed.',
      },
    });
  } catch (error) {
    console.error('Create assignment error:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ error: 'File upload error', details: error.message });
    }
    return res.status(500).json({ error: 'تعذر إنشاء المقال. تحقق من الملف ثم أعد المحاولة.' });
  }
});

// Retry a failed correction
router.post('/:id/retry', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  const assignment = await database.get(
    'SELECT id, status FROM assignments WHERE id = ? AND user_id = ?',
    req.params.id,
    req.user!.id
  ) as { id: string; status: string } | undefined;

  if (!assignment) {
    return res.status(404).json({ error: 'Assignment not found' });
  }
  if (assignment.status === 'processing') {
    return res.status(409).json({ error: 'التصحيح قيد المعالجة بالفعل.' });
  }
  if (assignment.status === 'completed') {
    return res.status(409).json({ error: 'هذا المقال مصحح بالفعل.' });
  }

  await database.run('DELETE FROM corrections WHERE assignment_id = ?', req.params.id);
  await database.run(
    'UPDATE assignments SET status = ?, processing_error = NULL WHERE id = ?',
    'pending',
    req.params.id
  );
  processCorrection(req.params.id).catch(console.error);

  return res.json({
    assignment: {
      id: req.params.id,
      status: 'pending',
      message: 'تمت إعادة إرسال المقال للتصحيح.',
    },
  });
});

// Get user assignments
router.get('/', authMiddleware, async (req, res) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 10;
  const offset = (page - 1) * limit;
  
  const database = await getDatabase();
  
  const assignments = await database.all(`
    SELECT
      a.id,
      a.user_id AS userId,
      a.title,
      a.assignment_type AS assignmentType,
      a.assignment_question AS assignmentQuestion,
      a.original_text AS originalText,
      a.student_answer_text AS studentAnswerText,
      a.academic_stream AS academicStream,
      a.grade_level AS gradeLevel,
      a.status,
      a.processing_error AS processingError,
      a.created_at AS createdAt,
      a.updated_at AS updatedAt,
      a.completed_at AS completedAt,
      c.overall_grade AS overallGrade,
      c.understanding_score AS understandingScore,
      c.analysis_score AS analysisScore,
      c.discussion_score AS discussionScore,
      c.synthesis_score AS synthesisScore,
      c.formal_score AS formalScore,
      c.created_at AS correctedAt
    FROM assignments a
    LEFT JOIN corrections c ON a.id = c.assignment_id
    WHERE a.user_id = ?
    ORDER BY a.created_at DESC
    LIMIT ? OFFSET ?
  `, req.user!.id, limit, offset);
  
  const total = await database.get(`
    SELECT COUNT(*) as count FROM assignments WHERE user_id = ?
  `, req.user!.id) as { count: number };
  
  res.json({
    assignments,
    pagination: {
      page,
      limit,
      total: total.count,
      totalPages: Math.ceil(total.count / limit),
    },
  });
});

// Get single assignment with correction
router.get('/:id', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  
  const assignment = await database.get(`
    SELECT
      a.id, a.user_id AS userId, a.title,
      a.assignment_type AS assignmentType,
      a.assignment_question AS assignmentQuestion,
      a.original_text AS originalText,
      a.student_answer_text AS studentAnswerText,
      a.student_answer_file_type AS studentAnswerFileType,
      a.ocr_extracted_text AS ocrExtractedText,
      a.academic_stream AS academicStream,
      a.grade_level AS gradeLevel,
      a.status, a.processing_error AS processingError,
      a.grading_rubric AS gradingRubric,
      a.teacher_documents AS teacherDocuments,
      a.created_at AS createdAt, a.updated_at AS updatedAt,
      a.completed_at AS completedAt,
      c.id AS correctionId,
      c.overall_grade AS overallGrade,
      c.understanding_score AS understandingScore,
      c.analysis_score AS analysisScore,
      c.discussion_score AS discussionScore,
      c.synthesis_score AS synthesisScore,
      c.formal_score AS formalScore,
      c.general_assessment AS generalAssessment,
      c.strengths, c.weaknesses,
      c.missing_elements AS missingElements,
      c.improvement_plan AS improvementPlan,
      c.improved_model AS improvedModel,
      c.sentence_corrections AS sentenceCorrections,
      c.error_details AS errorDetails,
      c.score_evidence AS scoreEvidence,
      c.ai_model_used AS aiModelUsed,
      c.processing_time_ms AS processingTimeMs,
      c.created_at AS correctedAt
    FROM assignments a
    LEFT JOIN corrections c ON a.id = c.assignment_id
    WHERE a.id = ? AND a.user_id = ?
  `, req.params.id, req.user!.id);
  
  if (!assignment) {
    return res.status(404).json({ error: 'Assignment not found' });
  }
  
  const parsedAssignment = {
    ...assignment,
    gradingRubric: assignment.gradingRubric ? JSON.parse(assignment.gradingRubric) : undefined,
    teacherDocuments: assignment.teacherDocuments ? JSON.parse(assignment.teacherDocuments) : undefined,
  };
  const correction = assignment.correctionId ? {
    id: assignment.correctionId,
    assignmentId: assignment.id,
    overallGrade: assignment.overallGrade,
    understandingScore: assignment.understandingScore,
    analysisScore: assignment.analysisScore,
    discussionScore: assignment.discussionScore,
    synthesisScore: assignment.synthesisScore,
    formalScore: assignment.formalScore,
    generalAssessment: assignment.generalAssessment,
    strengths: assignment.strengths ? JSON.parse(assignment.strengths) : [],
    weaknesses: assignment.weaknesses ? JSON.parse(assignment.weaknesses) : [],
    missingElements: assignment.missingElements ? JSON.parse(assignment.missingElements) : [],
    improvementPlan: assignment.improvementPlan ? JSON.parse(assignment.improvementPlan) : [],
    improvedModel: assignment.improvedModel,
    sentenceCorrections: assignment.sentenceCorrections ? JSON.parse(assignment.sentenceCorrections) : [],
    errorDetails: assignment.errorDetails ? JSON.parse(assignment.errorDetails) : [],
    scoreEvidence: assignment.scoreEvidence ? JSON.parse(assignment.scoreEvidence) : [],
    aiModelUsed: assignment.aiModelUsed,
    processingTimeMs: assignment.processingTimeMs,
    createdAt: assignment.correctedAt,
  } : undefined;
  res.json({ assignment: { ...parsedAssignment, correction } });
});

// Delete assignment
router.delete('/:id', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  
  const result = await database.run('DELETE FROM assignments WHERE id = ? AND user_id = ?', req.params.id, req.user!.id);
  
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Assignment not found' });
  }
  
  res.json({ message: 'Assignment deleted successfully' });
});

// Correction processing
async function processCorrection(assignmentId: string): Promise<void> {
  const database = await getDatabase();
  const startedAt = Date.now();
  await database.run(
    'UPDATE assignments SET status = ?, processing_error = NULL WHERE id = ?',
    'processing',
    assignmentId
  );

  try {
    const assignment = await database.get(
      'SELECT * FROM assignments WHERE id = ?',
      assignmentId
    ) as {
      user_id: string;
      assignment_question: string;
      original_text: string | null;
      student_answer_text: string | null;
      student_answer_file_path: string | null;
      student_answer_file_type: string | null;
      ocr_extracted_text: string | null;
      academic_stream: string;
      grade_level: string | null;
      grading_rubric: string | null;
    } | undefined;

    if (!assignment) {
      throw new Error('Assignment not found');
    }

    let studentAnswer = assignment.student_answer_text || assignment.ocr_extracted_text || '';
    if (!studentAnswer.trim() && assignment.student_answer_file_path) {
      const mimeType = assignment.student_answer_file_type === 'pdf' ? 'application/pdf' : 'image/png';
      try {
        const { text } = await extractTextFromDocument(assignment.student_answer_file_path, mimeType);
        studentAnswer = text;
        await database.run('UPDATE assignments SET ocr_extracted_text = ? WHERE id = ?', studentAnswer, assignmentId);
        await database.run(
          'UPDATE file_uploads SET status = ?, ocr_result = ? WHERE assignment_id = ?',
          'completed',
          studentAnswer,
          assignmentId
        );
      } catch (ocrError) {
        console.error('Correction OCR error:', ocrError);
        await database.run('UPDATE file_uploads SET status = ? WHERE assignment_id = ?', 'failed', assignmentId);
        throw new Error('تعذر استخراج النص من الصورة أو الملف. جرّب صورة أوضح أو اكتب الإجابة يدوياً.');
      }
    }

    if (!studentAnswer.trim()) {
      throw new Error('لا يوجد نص للإجابة. اكتب الإجابة أو أعد استخراج النص من الملف.');
    }

    const rubric = assignment.grading_rubric
      ? JSON.parse(assignment.grading_rubric)
      : undefined;
    const correction = await generateEssayCorrection({
      question: assignment.assignment_question,
      originalText: assignment.original_text,
      answer: studentAnswer,
      academicStream: assignment.academic_stream,
      academicLevel: assignment.grade_level || '2BAC',
      rubric,
    });

    await database.run(`
      INSERT INTO corrections (
        id, assignment_id, overall_grade, understanding_score, analysis_score,
        discussion_score, synthesis_score, formal_score, general_assessment,
        strengths, weaknesses, missing_elements, improvement_plan, improved_model,
        sentence_corrections, error_details, score_evidence, ai_model_used, processing_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      randomUUID(),
      assignmentId,
      correction.overallGrade,
      correction.understandingScore,
      correction.analysisScore,
      correction.discussionScore,
      correction.synthesisScore,
      correction.formalScore,
      correction.generalAssessment,
      JSON.stringify(correction.strengths),
      JSON.stringify(correction.weaknesses),
      JSON.stringify(correction.missingElements),
      JSON.stringify(correction.improvementPlan),
      correction.improvedModel,
      JSON.stringify(correction.sentenceCorrections),
      JSON.stringify(correction.errorDetails),
      JSON.stringify(correction.scoreEvidence),
      correction.aiModelUsed,
      Date.now() - startedAt
    );

    await database.run(
      'UPDATE assignments SET status = ?, processing_error = NULL, completed_at = CURRENT_TIMESTAMP WHERE id = ?',
      'completed',
      assignmentId
    );
  } catch (error) {
    console.error('Correction error:', error);
    const message = error instanceof Error ? error.message : 'حدث خطأ غير معروف أثناء التصحيح.';
    await database.run(
      'UPDATE assignments SET status = ?, processing_error = ? WHERE id = ?',
      'failed',
      message,
      assignmentId
    );
  }
}

export default router;