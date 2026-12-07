import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, HelpCircle, Loader2, RefreshCw, Send } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { api } from '../utils/api';
import type { Assignment, Correction, LearningConversation } from '../types';
import { levelShort, streamLabel } from '../constants/curriculum';

const scoreLabels: Record<string, string> = {
  understanding: 'الفهم',
  analysis: 'التحليل',
  discussion: 'المناقشة',
  synthesis: 'التركيب',
  formal: 'الجوانب الشكلية',
};

const errorTypeLabels: Record<string, string> = {
  philosophical: 'خطأ فلسفي',
  methodological: 'خطأ منهجي',
  argumentative: 'خطأ حجاجي',
  conceptual: 'خطأ تصوري',
  historical: 'خطأ تاريخي',
  linguistic: 'خطأ لغوي',
  relevance: 'خروج عن الموضوع',
};

export function CorrectionDetailPage() {
  const { id } = useParams();
  const [assignment, setAssignment] = useState<(Assignment & { correction?: Correction })>();
  const [conversations, setConversations] = useState<LearningConversation[]>([]);
  const [question, setQuestion] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [chatError, setChatError] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!id) {
        setError('معرّف المقال غير موجود.');
        setLoading(false);
        return;
      }
      try {
        const result = await api.getAssignment(id);
        if (active) {
          setAssignment(result.assignment);
          setError('');
          setLoading(false);
        }
      } catch {
        if (active) {
          setError('تعذر تحميل المقال. تحقق من اتصال الخادم ثم أعد المحاولة.');
          setLoading(false);
        }
      }
    };

    void load();
    const interval = window.setInterval(() => {
      if (active && (!assignment || assignment.status === 'pending' || assignment.status === 'processing')) {
        void load();
      }
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [id, assignment?.status]);

  useEffect(() => {
    if (!id || assignment?.status !== 'completed') return;
    api.getLearningHistory(id)
      .then((result) => setConversations(result.conversations.reverse()))
      .catch(() => setChatError('تعذر تحميل سجل المحادثة.'));
  }, [id, assignment?.status]);

  const retryCorrection = async () => {
    if (!id || retrying) return;
    setRetrying(true);
    setRetryError('');
    try {
      await api.retryAssignment(id);
      setAssignment((current) => current ? { ...current, status: 'pending', processingError: undefined } : current);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setRetryError(message || 'تعذرت إعادة المحاولة. حاول مرة أخرى.');
    } finally {
      setRetrying(false);
    }
  };

  const askQuestion = async (raw: string) => {
    const text = raw.trim();
    if (!id || text.length < 5 || sending) return;
    setSending(true);
    setChatError('');
    setPendingQuestion(text);
    setQuestion('');
    try {
      const result = await api.askLearningQuestion(id, { question: text });
      setConversations((current) => [...current, result.conversation]);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setChatError(message || 'تعذر الحصول على إجابة. حاول مرة أخرى بعد قليل.');
      setQuestion(text);
    } finally {
      setSending(false);
      setPendingQuestion('');
    }
  };

  const sendQuestion = async (event: FormEvent) => {
    event.preventDefault();
    await askQuestion(question);
  };

  const correction = assignment?.correction;

  const suggestions = useMemo(() => {
    const items = [
      'كيف أعمّق المناقشة في مقالي؟',
      'ما الفرق بين التحليل والمناقشة؟',
      'أعد صياغة جملة ضعيفة من مقالي',
      'أعطني مثالاً فلسفياً يناسب موضوعي',
      'كيف أستعمل موقف فيلسوف في التحليل؟',
    ];
    const weakness = correction?.weaknesses?.[0];
    if (weakness) {
      const short = weakness.length > 70 ? `${weakness.slice(0, 70)}…` : weakness;
      items.unshift(`كيف أعالج هذه الملاحظة: ${short}`);
    }
    return items.slice(0, 5);
  }, [correction]);

  return (
    <div className="main-content max-w-5xl" dir="rtl">
      <Link to="/my-corrections" className="inline-flex items-center gap-2 text-text-muted hover:text-primary mb-6">
        <ArrowRight className="w-5 h-5" /> العودة إلى التصحيحات
      </Link>

      {loading && !assignment ? (
        <Card><CardContent className="py-12 flex items-center justify-center gap-3 text-text-muted"><Loader2 className="animate-spin" /> جارٍ تحميل المقال...</CardContent></Card>
      ) : error && !assignment ? (
        <Card><CardContent role="alert" className="py-12 text-center text-error">{error}</CardContent></Card>
      ) : assignment?.status === 'failed' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3 text-error"><AlertTriangle /> تعذر إكمال التصحيح</CardTitle>
          </CardHeader>
          <CardContent>
            <p>{assignment.processingError || 'حدث خطأ أثناء تصحيح المقال.'}</p>
            <p className="mt-3 text-sm text-text-muted">قد تكون خدمة Gemini مشغولة مؤقتاً. يمكنك إعادة المحاولة الآن دون إعادة كتابة المقال.</p>
            <Button className="mt-4" onClick={retryCorrection} isLoading={retrying} leftIcon={<RefreshCw className="w-4 h-4" />}>
              إعادة المحاولة
            </Button>
            {retryError && <p role="alert" className="mt-3 text-sm text-error">{retryError}</p>}
          </CardContent>
        </Card>
      ) : assignment?.status === 'pending' || assignment?.status === 'processing' ? (
        <Card>
          <CardContent className="py-14 text-center">
            <Loader2 className="w-10 h-10 mx-auto mb-4 animate-spin text-primary" />
            <h1 className="text-xl font-bold">جارٍ تصحيح مقالك</h1>
            <p className="mt-2 text-text-muted">سيظهر التقرير هنا تلقائياً عند اكتمال التصحيح.</p>
            <p className="mt-1 text-sm text-text-muted">قد يستغرق التصحيح من 30 إلى 90 ثانية حسب ضغط الخدمة. مقالك محفوظ، ويمكنك متابعة صفحات أخرى ثم العودة.</p>
          </CardContent>
        </Card>
      ) : correction ? (
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-3"><CheckCircle2 className="text-primary" /> تقرير التصحيح</CardTitle></CardHeader>
            <CardContent>
              <p className="text-sm text-text-muted">{assignment?.title || 'مقال فلسفي'} · {assignment?.assignmentQuestion}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                <span className="badge badge-info">{levelShort(assignment?.gradeLevel)}</span>
                <span className="badge">{streamLabel(assignment?.academicStream)}</span>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-5">
                <div className="rounded-xl bg-primary/10 px-6 py-4 text-center"><p className="text-3xl font-bold text-primary">{Number(correction.overallGrade || 0).toFixed(1)}<span className="text-lg">/20</span></p><p className="mt-1 text-sm text-text-muted">النقطة الإجمالية</p></div>
                <p className="min-w-0 flex-1 leading-7">{correction.generalAssessment}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>التنقيط مع أدلة من إجابتك</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              {(correction.scoreEvidence || []).map((item) => (
                <div key={item.criterion} className="border-b border-border pb-4 last:border-0">
                  <div className="flex justify-between font-semibold"><span>{scoreLabels[item.criterion] || item.criterion}</span><span>{item.score}/{item.maxScore}</span></div>
                  <p className="mt-2 text-sm text-text-muted">«{item.evidence}»</p>
                  <p className="mt-1 text-sm">{item.reasoning}</p>
                </div>
              ))}
              {(!correction.scoreEvidence || correction.scoreEvidence.length === 0) && <p className="text-text-muted">لا تتوفر أدلة تفصيلية لهذا التصحيح.</p>}
            </CardContent>
          </Card>

          {correction.sentenceCorrections && correction.sentenceCorrections.length > 0 && (
            <Card>
              <CardHeader><CardTitle>تصحيحات على مستوى الجمل</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {correction.sentenceCorrections.map((item, index) => (
                  <div key={`${item.errorType}-${index}`} className="rounded-lg bg-tertiary p-4">
                    <p className="text-sm text-text-muted line-through">{item.original}</p>
                    <p className="mt-1 font-medium">{item.corrected}</p>
                    <p className="mt-2 text-sm text-text-secondary">{item.explanation}</p>
                    <span className="badge badge-info mt-3 inline-flex">{errorTypeLabels[item.errorType] || item.errorType}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <div className="grid gap-6 md:grid-cols-2">
            {[
              ['نقاط القوة', correction.strengths],
              ['ما يحتاج إلى تحسين', correction.weaknesses],
              ['عناصر ينقصها المقال', correction.missingElements],
              ['خطة التحسين', correction.improvementPlan],
            ].map(([title, items]) => (
              <Card key={title as string}><CardHeader><CardTitle>{title as string}</CardTitle></CardHeader><CardContent><ul className="list-disc space-y-2 pr-5">{(items as string[]).map((item, index) => <li key={`${title}-${index}`}>{item}</li>)}</ul></CardContent></Card>
            ))}
          </div>

          {correction.improvedModel && <Card><CardHeader><CardTitle>نموذج مقترح للتحسين</CardTitle></CardHeader><CardContent className="whitespace-pre-wrap leading-8">{correction.improvedModel}</CardContent></Card>}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><HelpCircle className="w-5 h-5" /> اسأل عن تصحيحك</CardTitle>
              <p className="mt-1 text-sm text-text-muted">
                اطرح سؤالاً محدداً عن مقالك؛ سيجيبك الأستاذ اعتماداً على نقطك وأدلة من إجابتك، لا بجواب عام.
              </p>
            </CardHeader>
            <CardContent>
              <div className="mb-5 space-y-4">
                {conversations.length === 0 && !sending && (
                  <div className="rounded-lg border border-dashed border-border p-4 text-sm text-text-muted">
                    لا توجد أسئلة بعد. اختر سؤالاً مقترحاً أو اكتب سؤالك أسفل.
                  </div>
                )}
                {conversations.map((conversation) => (
                  <div key={conversation.id} className="space-y-2">
                    <div className="rounded-lg bg-primary/10 p-4">
                      <p className="text-xs font-bold text-primary">سؤالك</p>
                      <p className="mt-1 font-semibold">{conversation.questionAr || conversation.question}</p>
                    </div>
                    <div className="rounded-lg bg-tertiary p-4">
                      <p className="text-xs font-bold text-text-muted">جواب الأستاذ</p>
                      <p className="mt-1 whitespace-pre-wrap leading-7">{conversation.answerAr || conversation.answer}</p>
                    </div>
                  </div>
                ))}
                {sending && pendingQuestion && (
                  <div className="space-y-2">
                    <div className="rounded-lg bg-primary/10 p-4">
                      <p className="text-xs font-bold text-primary">سؤالك</p>
                      <p className="mt-1 font-semibold">{pendingQuestion}</p>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg bg-tertiary p-4 text-sm text-text-muted">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      الأستاذ يقرأ تصحيحك ويجيب...
                    </div>
                  </div>
                )}
              </div>

              <div className="mb-4">
                <p className="mb-2 text-xs font-bold text-text-muted">أسئلة مقترحة</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="chip max-w-full text-right"
                      onClick={() => void askQuestion(suggestion)}
                      disabled={sending}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={sendQuestion} className="flex gap-3">
                <input
                  className="input min-w-0 flex-1"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  minLength={5}
                  placeholder="مثال: كيف أعمّق المناقشة في الفقرة الثانية؟"
                  aria-label="سؤالك عن التصحيح"
                  disabled={sending}
                />
                <Button type="submit" leftIcon={<Send className="w-4 h-4" />} isLoading={sending} disabled={question.trim().length < 5 || sending}>
                  إرسال
                </Button>
              </form>
              {chatError && <p role="alert" className="mt-3 text-sm text-error">{chatError}</p>}
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card><CardContent className="py-12 text-center text-text-muted">لم يتم إنشاء نتيجة التصحيح بعد.</CardContent></Card>
      )}
    </div>
  );
}
