import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthEnv } from '../auth.js';
import { ensureDbReady, type Db } from '../db.js';
import type { Env } from '../env.js';
import { submissionGuard } from '../site-guard.js';
import { extractTextFromDocument, generateEssayCorrection } from '../gemini.js';

const assignments = new Hono<AuthEnv>();

const ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB, same as the Express/multer setup

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface UploadedFile {
  bytes: Uint8Array;
  mimeType: string;
  originalName: string;
  size: number;
}

/** Extract + validate the `file` multipart field. Returns an error message when invalid. */
async function readUploadedFile(c: Context<AuthEnv>): Promise<UploadedFile | { error: string }> {
  const body = await c.req.parseBody();
  const file = body['file'];
  if (!(file instanceof File)) {
    return { error: 'اختر صورة أو ملف PDF أولاً.' };
  }
  if (!ALLOWED_MIMES.includes(file.type)) {
    return { error: 'Invalid file type. Only JPEG, PNG, WebP, and PDF are allowed.' };
  }
  if (file.size > MAX_FILE_SIZE) {
    return { error: 'File upload error: file is larger than 10MB.' };
  }
  return {
    bytes: new Uint8Array(await file.arrayBuffer()),
    mimeType: file.type,
    originalName: file.name,
    size: file.size,
  };
}

async function getAssignmentStatus(db: Db, assignmentId: string): Promise<string> {
  const row = await db.get<{ status: string }>(
    'SELECT status FROM assignments WHERE id = ?',
    assignmentId,
  );
  return row?.status ?? 'pending';
}

function parseJsonField(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }
  return value;
}

// OCR preview: extract text from an uploaded image/PDF without saving anything.
assignments.post('/ocr-preview', authMiddleware, async (c) => {
  const parsed = await readUploadedFile(c);
  if ('error' in parsed) {
    const status = parsed.error.startsWith('اختر') ? 400 : 400;
    return c.json({ error: parsed.error }, status);
  }

  try {
    const { text } = await extractTextFromDocument(c.env, parsed.bytes, parsed.mimeType);
    if (!text.trim()) {
      return c.json({ error: 'لم يتم العثور على نص. جرّب صورة أوضح أو اكتب الإجابة يدوياً.' }, 422);
    }
    return c.json({ text });
  } catch (error) {
    console.error('OCR preview failed:', error);
    return c.json({ error: 'تعذر استخراج النص من الملف. اكتب الإجابة يدوياً أو جرّب ملفاً آخر.' }, 422);
  }
});

// Validation schema (identical to the Express backend)
const createAssignmentSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  assignmentType: z.enum(['philosophical_text', 'quotation', 'open_question']),
  assignmentQuestion: z.string().min(10, 'Assignment question must be at least 10 characters'),
  originalText: z.string().optional(),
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

// Create assignment
assignments.post('/', authMiddleware, async (c) => {
  try {
    const body = await c.req.parseBody();

    let upload: UploadedFile | null = null;
    const rawFile = body['file'];
    if (rawFile instanceof File) {
      if (!ALLOWED_MIMES.includes(rawFile.type)) {
        return c.json({ error: 'Invalid file type. Only JPEG, PNG, WebP, and PDF are allowed.' }, 400);
      }
      if (rawFile.size > MAX_FILE_SIZE) {
        return c.json({ error: 'File upload error: file is larger than 10MB.' }, 400);
      }
      upload = {
        bytes: new Uint8Array(await rawFile.arrayBuffer()),
        mimeType: rawFile.type,
        originalName: rawFile.name,
        size: rawFile.size,
      };
    }

    const data = createAssignmentSchema.parse({
      title: typeof body['title'] === 'string' ? body['title'] : undefined,
      assignmentType: body['assignmentType'],
      assignmentQuestion: body['assignmentQuestion'],
      originalText: typeof body['originalText'] === 'string' ? body['originalText'] : undefined,
      studentAnswerText:
        typeof body['studentAnswerText'] === 'string' ? body['studentAnswerText'] : undefined,
      academicStream: body['academicStream'],
      gradeLevel: typeof body['gradeLevel'] === 'string' ? body['gradeLevel'] : undefined,
      gradingRubric: parseJsonField(body['gradingRubric']),
      teacherDocuments: parseJsonField(body['teacherDocuments']),
    });

    if (!data.studentAnswerText && !upload) {
      return c.json({ error: 'Either student answer text or file must be provided' }, 400);
    }

    const user = c.get('user');
    const db = await ensureDbReady(c.env);
    const guard = await submissionGuard(db, user.id);
    if (guard) {
      return guard.status === 503 ? c.json({ error: guard.message }, 503) : c.json({ error: guard.message }, 403);
    }
    const assignmentId = crypto.randomUUID();
    const ext = upload ? (upload.originalName.split('.').pop() || '') : '';
    const storedFilename = upload ? `${crypto.randomUUID()}.${ext}` : null;
    const fileType = upload ? (upload.mimeType.startsWith('image/') ? 'image' : 'pdf') : null;

    await db.run(
      `INSERT INTO assignments (
        id, user_id, title, assignment_type, assignment_question, original_text,
        student_answer_text, student_answer_file_path, student_answer_file_type,
        ocr_extracted_text, academic_stream, grade_level, status, grading_rubric, teacher_documents
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 'pending', ?, ?)`,
      assignmentId,
      user.id,
      data.title || null,
      data.assignmentType,
      data.assignmentQuestion,
      data.originalText || null,
      data.studentAnswerText || null,
      storedFilename,
      fileType,
      data.academicStream,
      data.gradeLevel,
      data.gradingRubric ? JSON.stringify(data.gradingRubric) : null,
      data.teacherDocuments ? JSON.stringify(data.teacherDocuments) : null,
    );

    if (upload) {
      await db.run(
        `INSERT INTO file_uploads (id, user_id, assignment_id, original_filename, stored_filename, file_path, mime_type, file_size, status, file_data)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'uploaded', ?)`,
        crypto.randomUUID(),
        user.id,
        assignmentId,
        upload.originalName,
        storedFilename,
        storedFilename,
        upload.mimeType,
        upload.size,
        bytesToBase64(upload.bytes),
      );
    }

    // OCR + grading run inside this request. (The Express version fired them
    // in the background, but on Cloudflare Workers post-response background
    // work via waitUntil is capped at ~30s — grading takes longer, so it must
    // be awaited while the client stays connected; HTTP requests themselves
    // have no wall-clock limit. A cron sweep backstops abandoned requests.)
    await processCorrection(c.env, assignmentId);
    const finalStatus = await getAssignmentStatus(db, assignmentId);

    return c.json(
      {
        assignment: {
          id: assignmentId,
          status: finalStatus,
          message: 'Assignment submitted successfully. Correction is being processed.',
        },
      },
      201,
    );
  } catch (error) {
    console.error('Create assignment error:', error);
    if (error instanceof z.ZodError) {
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    return c.json({ error: 'تعذر إنشاء المقال. تحقق من الملف ثم أعد المحاولة.' }, 500);
  }
});

// Retry a failed correction
assignments.post('/:id/retry', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const user = c.get('user');
  const id = c.req.param('id');

  const assignment = await db.get<{ id: string; status: string }>(
    'SELECT id, status FROM assignments WHERE id = ? AND user_id = ?',
    id,
    user.id,
  );
  if (!assignment) {
    return c.json({ error: 'Assignment not found' }, 404);
  }
  if (assignment.status === 'processing') {
    return c.json({ error: 'التصحيح قيد المعالجة بالفعل.' }, 409);
  }
  if (assignment.status === 'completed') {
    return c.json({ error: 'هذا المقال مصحح بالفعل.' }, 409);
  }

  await db.run('DELETE FROM corrections WHERE assignment_id = ?', id);
  await db.run("UPDATE assignments SET status = ?, processing_error = NULL WHERE id = ?", 'pending', id);
  // See create handler: processing is awaited inside the request because
  // Workers post-response background work (waitUntil) is capped at ~30s.
  await processCorrection(c.env, id);
  const finalStatus = await getAssignmentStatus(db, id);

  return c.json({
    assignment: {
      id,
      status: finalStatus,
      message: 'تمت إعادة إرسال المقال للتصحيح.',
    },
  });
});

// Get user assignments
assignments.get('/', authMiddleware, async (c) => {
  const page = parseInt(c.req.query('page') ?? '') || 1;
  const limit = parseInt(c.req.query('limit') ?? '') || 10;
  const offset = (page - 1) * limit;
  const user = c.get('user');

  const db = await ensureDbReady(c.env);

  const rows = await db.all(
    `SELECT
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
    LIMIT ? OFFSET ?`,
    user.id,
    limit,
    offset,
  );

  const totalRow = await db.get<{ count: number | bigint }>(
    'SELECT COUNT(*) as count FROM assignments WHERE user_id = ?',
    user.id,
  );
  const total = Number(totalRow?.count ?? 0);

  return c.json({
    assignments: rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

// Get single assignment with correction
assignments.get('/:id', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const user = c.get('user');

  const assignment = await db.get<Record<string, unknown>>(
    `SELECT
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
    WHERE a.id = ? AND a.user_id = ?`,
    c.req.param('id'),
    user.id,
  );

  if (!assignment) {
    return c.json({ error: 'Assignment not found' }, 404);
  }

  const parseJson = (value: unknown): unknown => {
    if (typeof value !== 'string' || !value) return value ?? undefined;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  };

  const parsedAssignment = {
    ...assignment,
    gradingRubric:
      typeof assignment.gradingRubric === 'string' && assignment.gradingRubric
        ? (parseJson(assignment.gradingRubric) as unknown)
        : undefined,
    teacherDocuments:
      typeof assignment.teacherDocuments === 'string' && assignment.teacherDocuments
        ? (parseJson(assignment.teacherDocuments) as unknown)
        : undefined,
  };

  const correction = assignment.correctionId
    ? {
        id: assignment.correctionId,
        assignmentId: assignment.id,
        overallGrade: assignment.overallGrade,
        understandingScore: assignment.understandingScore,
        analysisScore: assignment.analysisScore,
        discussionScore: assignment.discussionScore,
        synthesisScore: assignment.synthesisScore,
        formalScore: assignment.formalScore,
        generalAssessment: assignment.generalAssessment,
        strengths: parseJson(assignment.strengths) ?? [],
        weaknesses: parseJson(assignment.weaknesses) ?? [],
        missingElements: parseJson(assignment.missingElements) ?? [],
        improvementPlan: parseJson(assignment.improvementPlan) ?? [],
        improvedModel: assignment.improvedModel,
        sentenceCorrections: parseJson(assignment.sentenceCorrections) ?? [],
        errorDetails: parseJson(assignment.errorDetails) ?? [],
        scoreEvidence: parseJson(assignment.scoreEvidence) ?? [],
        aiModelUsed: assignment.aiModelUsed,
        processingTimeMs: assignment.processingTimeMs,
        createdAt: assignment.correctedAt,
      }
    : undefined;

  return c.json({ assignment: { ...parsedAssignment, correction } });
});

// Delete assignment
assignments.delete('/:id', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const user = c.get('user');
  const id = c.req.param('id');

  // Remove the stored upload too (the FK only nulls assignment_id otherwise).
  await db.run('DELETE FROM file_uploads WHERE assignment_id = ? AND user_id = ?', id, user.id);
  const result = await db.run('DELETE FROM assignments WHERE id = ? AND user_id = ?', id, user.id);

  if (result.changes === 0) {
    return c.json({ error: 'Assignment not found' }, 404);
  }

  return c.json({ message: 'Assignment deleted successfully' });
});

// Correction processing (OCR from the stored upload if needed, then Gemini grading)
async function processCorrection(env: Env, assignmentId: string): Promise<void> {
  const db = await ensureDbReady(env);
  const startedAt = Date.now();
  await db.run(
    'UPDATE assignments SET status = ?, processing_error = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
    'processing',
    assignmentId,
  );

  try {
    const assignment = (await db.get(
      'SELECT * FROM assignments WHERE id = ?',
      assignmentId,
    )) as {
      assignment_question: string;
      original_text: string | null;
      student_answer_text: string | null;
      student_answer_file_path: string | null;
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
      const upload = await db.get<{ mime_type: string; file_data: string | null }>(
        'SELECT mime_type, file_data FROM file_uploads WHERE assignment_id = ? ORDER BY created_at DESC LIMIT 1',
        assignmentId,
      );
      if (!upload?.file_data) {
        throw new Error('تعذر استخراج النص من الصورة أو الملف. جرّب صورة أوضح أو اكتب الإجابة يدوياً.');
      }
      try {
        const { text } = await extractTextFromDocument(env, base64ToBytes(upload.file_data), upload.mime_type);
        studentAnswer = text;
        await db.run('UPDATE assignments SET ocr_extracted_text = ? WHERE id = ?', studentAnswer, assignmentId);
        await db.run(
          'UPDATE file_uploads SET status = ?, ocr_result = ? WHERE assignment_id = ?',
          'completed',
          studentAnswer,
          assignmentId,
        );
      } catch (ocrError) {
        console.error('Correction OCR error:', ocrError);
        await db.run('UPDATE file_uploads SET status = ? WHERE assignment_id = ?', 'failed', assignmentId);
        throw new Error('تعذر استخراج النص من الصورة أو الملف. جرّب صورة أوضح أو اكتب الإجابة يدوياً.');
      }
    }

    if (!studentAnswer.trim()) {
      throw new Error('لا يوجد نص للإجابة. اكتب الإجابة أو أعد استخراج النص من الملف.');
    }

    const rubric = assignment.grading_rubric ? JSON.parse(assignment.grading_rubric) : undefined;
    const correction = await generateEssayCorrection(env, {
      question: assignment.assignment_question,
      originalText: assignment.original_text,
      answer: studentAnswer,
      academicStream: assignment.academic_stream,
      academicLevel: assignment.grade_level || '2BAC',
      rubric,
    });

    await db.run(
      `INSERT INTO corrections (
        id, assignment_id, overall_grade, understanding_score, analysis_score,
        discussion_score, synthesis_score, formal_score, general_assessment,
        strengths, weaknesses, missing_elements, improvement_plan, improved_model,
        sentence_corrections, error_details, score_evidence, ai_model_used, processing_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      crypto.randomUUID(),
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
      Date.now() - startedAt,
    );

    await db.run(
      'UPDATE assignments SET status = ?, processing_error = NULL, updated_at = CURRENT_TIMESTAMP, completed_at = CURRENT_TIMESTAMP WHERE id = ?',
      'completed',
      assignmentId,
    );
  } catch (error) {
    console.error('Correction error:', error);
    // A concurrent runner (cron sweep) may have finished first: never
    // overwrite a completed correction with a failure.
    const existing = await db.get<{ id: string }>(
      'SELECT id FROM corrections WHERE assignment_id = ?',
      assignmentId,
    );
    if (existing) {
      await db.run(
        'UPDATE assignments SET status = ?, processing_error = NULL, updated_at = CURRENT_TIMESTAMP, completed_at = CURRENT_TIMESTAMP WHERE id = ?',
        'completed',
        assignmentId,
      );
      return;
    }
    const message = error instanceof Error ? error.message : 'حدث خطأ غير معروف أثناء التصحيح.';
    await db.run(
      'UPDATE assignments SET status = ?, processing_error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      'failed',
      message,
      assignmentId,
    );
  }
}

/**
 * Cron backstop (see worker.ts `scheduled`): completes the oldest assignment
 * left 'pending', or stuck in 'processing' for over 10 minutes (e.g. the
 * browser was closed mid-correction). One assignment per run keeps us well
 * inside the free plan's 50-subrequests-per-invocation limit. Claiming is
 * atomic so overlapping sweeps cannot process the same assignment twice.
 */
export async function processStuckAssignments(env: Env): Promise<void> {
  const db = await ensureDbReady(env);
  const candidates = await db.all<{ id: string; status: string; updated_at: string | null }>(
    `SELECT id, status, updated_at FROM assignments
     WHERE status = 'pending'
        OR (status = 'processing' AND (updated_at IS NULL OR updated_at < datetime('now', '-10 minutes')))
     ORDER BY created_at ASC
     LIMIT 1`,
  );

  for (const candidate of candidates) {
    const claim =
      candidate.status === 'pending'
        ? await db.run(
            "UPDATE assignments SET status = 'processing', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'",
            candidate.id,
          )
        : await db.run(
            "UPDATE assignments SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'processing' AND updated_at IS ?",
            candidate.id,
            candidate.updated_at,
          );
    if (claim.changes === 0) continue;
    await processCorrection(env, candidate.id);
  }
}

export default assignments;
