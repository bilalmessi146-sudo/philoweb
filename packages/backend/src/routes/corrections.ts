import express from 'express';
import { z } from 'zod';
import { randomUUID } from 'crypto';
import { authMiddleware } from '../utils/auth.js';
import { getDatabase } from '../db/index.js';
import { generateArabicTutorAnswer } from '../services/gemini.js';

const router = express.Router();

// Get correction details for an assignment
router.get('/:assignmentId', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  
  const correction = await database.get(`
    SELECT c.*, a.assignment_type, a.assignment_question, a.original_text, a.student_answer_text, a.academic_stream
    FROM corrections c
    JOIN assignments a ON c.assignment_id = a.id
    WHERE c.assignment_id = ? AND a.user_id = ?
  `, req.params.assignmentId, req.user!.id);
  
  if (!correction) {
    return res.status(404).json({ error: 'Correction not found' });
  }
  
  // Parse JSON fields
  const jsonFields = ['strengths', 'weaknesses', 'missing_elements', 'improvement_plan', 'sentence_corrections', 'error_details', 'score_evidence'];
  for (const field of jsonFields) {
    if (correction[field]) {
      correction[field] = JSON.parse(correction[field]);
    }
  }
  
  res.json({ correction });
});

// Get error categories
router.get('/meta/error-categories', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  const categories = await database.all('SELECT * FROM error_categories ORDER BY severity DESC');
  res.json({ categories });
});

// Submit learning question
router.post('/:assignmentId/learning', authMiddleware, async (req, res) => {
  try {
    const schema = z.object({
      question: z.string().min(5, 'Question must be at least 5 characters'),
      questionAr: z.string().optional(),
    });
    
    const data = schema.parse(req.body);
    
    const database = await getDatabase();
    
    // Verify assignment belongs to user
    const assignment = await database.get(`
      SELECT id, assignment_question, student_answer_text, ocr_extracted_text, grade_level
      FROM assignments WHERE id = ? AND user_id = ?
    `, req.params.assignmentId, req.user!.id) as {
      id: string;
      assignment_question: string;
      student_answer_text: string | null;
      ocr_extracted_text: string | null;
      grade_level: string | null;
    } | undefined;
    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found' });
    }
    const existingCorrection = await database.get(
      'SELECT general_assessment FROM corrections WHERE assignment_id = ?',
      req.params.assignmentId
    ) as { general_assessment: string | null } | undefined;
    const answerText = assignment.student_answer_text || assignment.ocr_extracted_text || '';
    const answer = await generateArabicTutorAnswer({
      question: data.questionAr || data.question,
      assignmentQuestion: assignment.assignment_question,
      studentAnswer: answerText,
      correctionSummary: existingCorrection?.general_assessment || 'لم يصدر التصحيح بعد.',
      academicLevel: assignment.grade_level || '2BAC',
    });

    const conversationId = randomUUID();
    await database.run(`
      INSERT INTO learning_conversations (id, user_id, assignment_id, question, answer, question_ar, answer_ar)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, conversationId, req.user!.id, req.params.assignmentId, data.question, answer, data.questionAr || data.question, answer);
    
    res.json({
      conversation: {
        id: conversationId,
        question: data.question,
        answer,
        questionAr: data.questionAr || data.question,
        answerAr: answer,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation error', details: error.errors });
    }
    throw error;
  }
});

// Get learning history
router.get('/:assignmentId/learning', authMiddleware, async (req, res) => {
  const database = await getDatabase();
  const conversations = await database.all(`
    SELECT * FROM learning_conversations 
    WHERE user_id = ? AND assignment_id = ?
    ORDER BY created_at DESC
  `, req.user!.id, req.params.assignmentId);
  
  res.json({ conversations });
});

export default router;