import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { api } from '../utils/api';
import type { AssignmentType } from '../types';
import {
  levelLabel,
  storedLevel,
  storedStream,
  streamLabel,
} from '../constants/curriculum';
import { useSiteStatus } from '../hooks/useSiteStatus';
import { FileText, Upload, Send, ScanText, X, Lightbulb, GraduationCap, Settings2, Wrench } from 'lucide-react';

const ASSIGNMENT_TYPES: Array<{ value: AssignmentType; label: string }> = [
  { value: 'open_question', label: 'سؤال مفتوح / إشكال فلسفي' },
  { value: 'philosophical_text', label: 'تحليل نص فلسفي' },
  { value: 'quotation', label: 'شرح اقتباس فلسفي' },
];

export function NewCorrectionPage() {
  const siteStatus = useSiteStatus();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const level = storedLevel();
  const academicStream = storedStream(level);
  const [assignmentType, setAssignmentType] = useState<AssignmentType>('open_question');
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [answer, setAnswer] = useState('');
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [file, setFile] = useState<File>();
  const [dragging, setDragging] = useState(false);

  const needsOriginalText = assignmentType !== 'open_question';
  const canSubmit = question.trim().length >= 10 && (answer.trim().length > 0 || Boolean(file));

  const pickFile = (selected?: File) => {
    if (!selected) return;
    setError('');
    setFile(selected);
  };

  const extractText = async () => {
    if (!file) return;
    setExtracting(true);
    setError('');
    try {
      const result = await api.previewOCR(file);
      setAnswer(result.text);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message || 'تعذر استخراج النص. يمكنك كتابة الإجابة يدوياً أو تجربة صورة أوضح.');
    } finally {
      setExtracting(false);
    }
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError('');
    try {
      const result = await api.createAssignment({
        title: title.trim() || 'مقال فلسفي',
        assignmentType,
        assignmentQuestion: question.trim(),
        originalText: needsOriginalText && originalText.trim() ? originalText.trim() : undefined,
        studentAnswerText: answer.trim() || undefined,
        academicStream,
        gradeLevel: level,
      }, file);
      navigate(`/correction/${result.assignment.id}`);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message || 'تعذر إرسال المقال. تحقق من اتصال الخادم ثم أعد المحاولة.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="main-content max-w-6xl" dir="rtl">
      <div className="mb-8">
        <div className="flex items-center gap-2 text-sm text-primary mb-2">
          <GraduationCap className="w-4 h-4" />
          <span>تصحيح وفق المنهجية المغربية</span>
        </div>
        <h1 className="text-3xl font-bold">تصحيح مقال جديد</h1>
        <p className="text-text-muted mt-2">
          سيُصحح مقالك حسب مستواك وشعبتك المسجلين في الإعدادات، ثم اكتب إجابتك أو ارفع صورة واضحة لها. سيصحح الذكاء الاصطناعي مقالك وفق شبكة التنقيط الرسمية.
        </p>
      </div>

      {siteStatus.maintenance.enabled && (
        <div className="mb-6 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm font-semibold leading-relaxed text-amber-700 dark:text-amber-400">
          <Wrench className="mt-0.5 h-4 w-4 flex-shrink-0" />
          <span>
            {siteStatus.maintenance.text || 'التصحيح متوقف مؤقتاً، نعود قريباً إن شاء الله.'}
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>المستوى والشعبة</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/15 bg-primary/5 p-4 text-sm text-text-secondary">
                <p>
                  سيُصحح المقال حسب منهجية <strong className="text-text-primary">{levelLabel(level)}</strong> وشعبة{' '}
                  <strong className="text-text-primary">{streamLabel(academicStream)}</strong>.
                </p>
                <Link
                  to="/settings"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  تغيير المستوى من الإعدادات
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>محتوى المقال</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <Select
                label="نوع النشاط"
                value={assignmentType}
                onChange={(e) => setAssignmentType(e.target.value as AssignmentType)}
                options={ASSIGNMENT_TYPES}
              />
              <Input
                label="عنوان المقال"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: الحرية والمسؤولية"
              />

              <label className="block">
                <span className="block text-sm font-medium mb-2">
                  {needsOriginalText ? 'النص أو الاقتباس المطلوب تحليله *' : 'السؤال الفلسفي *'}
                </span>
                <textarea
                  className="input w-full min-h-28"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={needsOriginalText ? 'انسخ النص أو الاقتباس هنا...' : 'اكتب موضوع المقال أو الإشكال...'}
                />
                <span className="mt-1 block text-xs text-text-muted">{question.trim().length} حرفاً · 10 أحرف على الأقل</span>
              </label>

              {needsOriginalText && (
                <label className="block">
                  <span className="block text-sm font-medium mb-2">ملاحظات إضافية حول النص (اختياري)</span>
                  <textarea
                    className="input w-full min-h-20"
                    value={originalText}
                    onChange={(e) => setOriginalText(e.target.value)}
                    placeholder="سياق النص أو السؤال المرافق إن وجد..."
                  />
                </label>
              )}

              <label className="block">
                <span className="block text-sm font-medium mb-2">إجابة الطالب *</span>
                <textarea
                  className="input w-full min-h-64"
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="انسخ إجابتك هنا، أو ارفع صورة لها من الجانب..."
                />
                <span className="mt-1 block text-xs text-text-muted">
                  {answer.trim().length} حرفاً
                  {file && !answer.trim() ? ' · سيتم استخراج النص من الملف تلقائياً' : ''}
                </span>
              </label>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>صورة أو PDF</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click();
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  pickFile(event.dataTransfer.files?.[0]);
                }}
                className={`border-2 border-dashed rounded-xl min-h-36 flex flex-col items-center justify-center cursor-pointer transition-colors p-4 text-center ${
                  dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary'
                }`}
              >
                {file ? <FileText className="w-8 h-8 text-primary mb-2" /> : <Upload className="w-8 h-8 text-text-muted mb-2" />}
                <span className="text-sm font-medium">{file?.name || 'اسحب الملف هنا أو اضغط للاختيار'}</span>
                <span className="mt-1 text-xs text-text-muted">JPG أو PNG أو WebP أو PDF · حتى 10 ميغابايت</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  className="hidden"
                  onChange={(e) => pickFile(e.target.files?.[0])}
                />
              </div>

              {file && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-tertiary px-3 py-2 text-sm">
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    className="text-text-muted hover:text-error"
                    onClick={() => {
                      setFile(undefined);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    aria-label="إزالة الملف"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {file && (
                <Button fullWidth variant="outline" className="mt-4" leftIcon={<ScanText className="w-5 h-5" />} onClick={extractText} isLoading={extracting}>
                  استخراج النص للمراجعة
                </Button>
              )}
              <p className="mt-3 text-xs text-text-muted">
                يقرأ الذكاء الاصطناعي الصور والخط اليدوي. راجع النص المستخرج وعدّله قبل الإرسال.
              </p>
            </CardContent>
          </Card>

          <Card variant="outlined">
            <CardContent className="text-sm text-text-secondary">
              <div className="mb-2 flex items-center gap-2 font-semibold text-text-primary">
                <Lightbulb className="w-4 h-4 text-warning" />
                نصائح سريعة
              </div>
              <ul className="list-disc space-y-1 pr-5">
                <li>اكتب مقدمة تؤطر الإشكال بوضوح.</li>
                <li>حلل المفاهيم قبل عرض المواقف.</li>
                <li>وازن بين التحليل والمناقشة.</li>
                <li>اختم بتركيب يربط الأفكار.</li>
              </ul>
            </CardContent>
          </Card>

          {error && <p role="alert" className="rounded-lg bg-error/10 p-3 text-sm text-error">{error}</p>}

          <Button
            fullWidth
            leftIcon={<Send className="w-5 h-5" />}
            onClick={submit}
            isLoading={saving}
            disabled={!canSubmit}
          >
            إرسال للتصحيح
          </Button>
        </div>
      </div>
    </div>
  );
}
