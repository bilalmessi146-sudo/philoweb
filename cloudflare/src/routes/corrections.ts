import { Hono } from 'hono';
import { z } from 'zod';
import { authMiddleware, type AuthEnv } from '../auth.js';
import { ensureDbReady } from '../db.js';
import { generateArabicTutorAnswer } from '../gemini.js';

const corrections = new Hono<AuthEnv>();

// Get correction details for an assignment
corrections.get('/:assignmentId', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const user = c.get('user');

  const correction = (await db.get<Record<string, unknown>>(
    `SELECT c.*, a.assignment_type, a.assignment_question, a.original_text, a.student_answer_text, a.academic_stream
    FROM corrections c
    JOIN assignments a ON c.assignment_id = a.id
    WHERE c.assignment_id = ? AND a.user_id = ?`,
    c.req.param('assignmentId'),
    user.id,
  )) as Record<string, unknown> | undefined;

  if (!correction) {
    return c.json({ error: 'Correction not found' }, 404);
  }

  const jsonFields = [
    'strengths',
    'weaknesses',
    'missing_elements',
    'improvement_plan',
    'sentence_corrections',
    'error_details',
    'score_evidence',
  ];
  for (const field of jsonFields) {
    const value = correction[field];
    if (typeof value === 'string' && value) {
      try {
        correction[field] = JSON.parse(value);
      } catch {
        // keep raw value
      }
    }
  }

  return c.json({ correction });
});

// Get error categories
corrections.get('/meta/error-categories', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const categories = await db.all('SELECT * FROM error_categories ORDER BY severity DESC');
  return c.json({ categories });
});

// Submit learning question
corrections.post('/:assignmentId/learning', authMiddleware, async (c) => {
  try {
    const schema = z.object({
      question: z.string().min(5, 'Question must be at least 5 characters'),
      questionAr: z.string().optional(),
    });

    const data = schema.parse(await c.req.json());
    const db = await ensureDbReady(c.env);
    const user = c.get('user');
    const assignmentId = c.req.param('assignmentId');

    const assignment = await db.get<{
      id: string;
      assignment_question: string;
      student_answer_text: string | null;
      ocr_extracted_text: string | null;
      grade_level: string | null;
    }>(
      `SELECT id, assignment_question, student_answer_text, ocr_extracted_text, grade_level
      FROM assignments WHERE id = ? AND user_id = ?`,
      assignmentId,
      user.id,
    );
    if (!assignment) {
      return c.json({ error: 'Assignment not found' }, 404);
    }

    const existingCorrection = await db.get<{ general_assessment: string | null }>(
      'SELECT general_assessment FROM corrections WHERE assignment_id = ?',
      assignmentId,
    );
    const answerText = assignment.student_answer_text || assignment.ocr_extracted_text || '';
    const answer = await generateArabicTutorAnswer(c.env, {
      question: data.questionAr || data.question,
      assignmentQuestion: assignment.assignment_question,
      studentAnswer: answerText,
      correctionSummary: existingCorrection?.general_assessment || 'لم يصدر التصحيح بعد.',
      academicLevel: assignment.grade_level || '2BAC',
    });

    const conversationId = crypto.randomUUID();
    await db.run(
      `INSERT INTO learning_conversations (id, user_id, assignment_id, question, answer, question_ar, answer_ar)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      conversationId,
      user.id,
      assignmentId,
      data.question,
      answer,
      data.questionAr || data.question,
      answer,
    );

    return c.json({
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
      return c.json({ error: 'Validation error', details: error.errors }, 400);
    }
    throw error;
  }
});

// Get learning history
corrections.get('/:assignmentId/learning', authMiddleware, async (c) => {
  const db = await ensureDbReady(c.env);
  const user = c.get('user');
  const conversations = await db.all(
    `SELECT * FROM learning_conversations
    WHERE user_id = ? AND assignment_id = ?
    ORDER BY created_at DESC`,
    user.id,
    c.req.param('assignmentId'),
  );

  return c.json({ conversations });
});

export default corrections;
