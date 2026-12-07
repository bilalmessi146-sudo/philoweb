import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useTheme } from '../context/ThemeContext';
import type { AcademicStream, GradeLevel } from '../types';
import {
  GRADE_LEVELS,
  STREAMS_BY_LEVEL,
  levelLabel,
  saveProfile,
  storedLevel,
  storedStream,
  streamLabel,
} from '../constants/curriculum';
import { getVisitorId } from '../hooks/useVisitTracker';
import { Check, GraduationCap, MessageSquare, Palette, Send, User } from 'lucide-react';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [name, setName] = useState(() => localStorage.getItem('philo-guest-name')?.trim() || '');
  const [level, setLevel] = useState<GradeLevel>(() => storedLevel());
  const [stream, setStream] = useState<AcademicStream>(() => storedStream(storedLevel()));
  const [saved, setSaved] = useState(false);
  const [nameError, setNameError] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [messageState, setMessageState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [messageError, setMessageError] = useState('');

  const sendMessage = async () => {
    const body = messageBody.trim();
    if (body.length < 3) {
      setMessageError('اكتب رسالة من 3 أحرف على الأقل.');
      return;
    }
    setMessageError('');
    setMessageState('sending');
    try {
      const response = await fetch('/api/site/messages', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          visitorId: getVisitorId(),
          name: name.trim() || 'زائر',
          level,
          body,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذّر إرسال الرسالة.');
      }
      setMessageBody('');
      setMessageState('sent');
    } catch (error) {
      setMessageState('idle');
      setMessageError(error instanceof Error ? error.message : 'تعذّر إرسال الرسالة.');
    }
  };

  const streamOptions = useMemo(() => STREAMS_BY_LEVEL[level], [level]);

  const changeLevel = (value: GradeLevel) => {
    setLevel(value);
    setStream(STREAMS_BY_LEVEL[value][0].value);
    setSaved(false);
  };

  const save = () => {
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setNameError('أدخل اسماً من حرفين على الأقل');
      return;
    }
    setNameError('');
    localStorage.setItem('philo-guest-name', cleanName);
    saveProfile(level, stream);
    setSaved(true);
    window.setTimeout(() => window.location.reload(), 500);
  };

  return (
    <div className="main-content max-w-4xl" dir="rtl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">الإعدادات</h1>
        <p className="text-text-muted mt-2">خصص ملفك الدراسي وتجربتك في الموقع.</p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User className="w-5 h-5 text-primary" /> الملف الشخصي</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="الاسم المعروض"
              value={name}
              onChange={(e) => { setName(e.target.value); setNameError(''); setSaved(false); }}
              error={nameError}
              placeholder="مثال: بلال فيلو"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" /> المستوى الدراسي</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="اختيار المستوى الدراسي">
              {GRADE_LEVELS.map((item) => {
                const active = level === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => changeLevel(item.value)}
                    aria-pressed={active}
                    className={[
                      'rounded-xl border px-2 py-3 text-center transition-colors',
                      active
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-text-secondary hover:border-primary/40',
                    ].join(' ')}
                  >
                    <span className="block text-sm font-bold">{item.label}</span>
                    <span className="mt-0.5 block text-[11px] opacity-75">{item.short}</span>
                  </button>
                );
              })}
            </div>

            <Select
              label="الشعبة"
              value={stream}
              onChange={(e) => { setStream(e.target.value as AcademicStream); setSaved(false); }}
              options={streamOptions}
            />

            <div className="rounded-lg bg-primary/5 border border-primary/15 p-3 text-sm text-text-secondary">
              سيعتمد الموقع مستوى <strong>{levelLabel(level)}</strong> وشعبة <strong>{streamLabel(stream)}</strong> في
              الدروس والمجزوءات وقاعدة المعرفة والمنهجية وكل تصحيح جديد. لن تظهر لك مواد مستوى آخر.
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Palette className="w-5 h-5 text-primary" /> المظهر</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>الوضع الداكن</Button>
            <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>الوضع الفاتح</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-primary" /> راسل مالك الموقع
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-text-muted leading-relaxed">
              عندك اقتراح أو لاحظت مشكلة؟ اكتب رسالتك وستصل مباشرة إلى مالك الموقع.
            </p>
            <textarea
              value={messageBody}
              onChange={(event) => {
                setMessageBody(event.target.value);
                setMessageState('idle');
                setMessageError('');
              }}
              rows={4}
              maxLength={1000}
              placeholder="اكتب ملاحظتك هنا…"
              className="w-full resize-none rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={() => void sendMessage()}
                disabled={messageState === 'sending' || messageBody.trim().length < 3}
                leftIcon={<Send className="w-4 h-4" />}
              >
                {messageState === 'sending' ? 'جارٍ الإرسال…' : 'إرسال الرسالة'}
              </Button>
              {messageState === 'sent' && <span className="text-sm text-success">وصلت رسالتك ✓ شكراً لك.</span>}
              {messageError && <span className="text-sm text-error">{messageError}</span>}
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button onClick={save} leftIcon={<Check className="w-4 h-4" />}>حفظ الإعدادات</Button>
          {saved && <span className="text-sm text-success">تم الحفظ، جارٍ تحديث الصفحة...</span>}
        </div>
      </div>
    </div>
  );
}
