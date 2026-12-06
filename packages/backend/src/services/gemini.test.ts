import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateEssayCorrection } from './gemini.js';

const sampleCorrection = {
  understandingScore: 4,
  analysisScore: 5,
  discussionScore: 5,
  synthesisScore: 3,
  formalScore: 3,
  generalAssessment: 'تحليل متماسك.',
  strengths: ['وضوح الأطروحة'],
  weaknesses: ['تحتاج المناقشة إلى توسع'],
  missingElements: [],
  improvementPlan: ['قارن بين المواقف'],
  improvedModel: 'نموذج مقترح.',
  scoreEvidence: [
    { criterion: 'understanding', score: 4, maxScore: 4, evidence: 'الأطروحة هي...', reasoning: 'فهم واضح.' },
    { criterion: 'analysis', score: 5, maxScore: 5, evidence: 'لأن...', reasoning: 'تحليل مستوفٍ.' },
    { criterion: 'discussion', score: 5, maxScore: 5, evidence: 'من جهة أخرى...', reasoning: 'مقارنة جيدة.' },
    { criterion: 'synthesis', score: 3, maxScore: 3, evidence: 'نستنتج...', reasoning: 'خلاصة مرتبطة.' },
    { criterion: 'formal', score: 3, maxScore: 3, evidence: 'وبالتالي...', reasoning: 'صياغة سليمة.' },
  ],
  sentenceCorrections: [],
};

function mockGeminiResponse(result: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(result) }] }],
    }),
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('generateEssayCorrection', () => {
  it('uses the server key and returns validated evidence-backed scores', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    vi.stubEnv('GEMINI_MODEL', 'gemini-test');
    const fetchMock = mockGeminiResponse(sampleCorrection);

    const result = await generateEssayCorrection({
      question: 'ما العلاقة بين الحرية والمسؤولية؟',
      answer: 'الحرية اختيار واع والمسؤولية تحمل نتائج الاختيار.',
      academicStream: 'SMA',
    });

    expect(result.overallGrade).toBe(20);
    expect(result.scoreEvidence).toHaveLength(5);
    expect(result.aiModelUsed).toBe('gemini-test');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      expect.objectContaining({
        headers: expect.objectContaining({ 'x-goog-api-key': 'test-key' }),
      })
    );
  });

  it('rejects score evidence that disagrees with rubric scores', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    const inconsistent = {
      ...sampleCorrection,
      scoreEvidence: sampleCorrection.scoreEvidence.map((item) =>
        item.criterion === 'analysis' ? { ...item, score: 2 } : item
      ),
    };
    mockGeminiResponse(inconsistent);

    await expect(generateEssayCorrection({
      question: 'ما العلاقة بين الحرية والمسؤولية؟',
      answer: 'الحرية اختيار واع.',
      academicStream: 'SMA',
    })).rejects.toThrow('نتيجة التصحيح غير متسقة');
  });
});
