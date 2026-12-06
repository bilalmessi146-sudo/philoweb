import React, { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { LogoMark, LogoWordmark } from '../components/brand/Logo';
import { GraduationCap, Sparkles, ShieldCheck, ScanText, User, ArrowLeft } from 'lucide-react';

const HIGHLIGHTS = [
  { icon: ScanText, title: 'اقرأ مقالك من صورة', text: 'صوّر ورقتك بخط اليد وسيستخرج النظام النص ثم يصححه.' },
  { icon: Sparkles, title: 'تصحيح وفق المنهجية', text: 'مقدمة، تحليل، مناقشة، تركيب، وشبكة تنقيط مغربية رسمية.' },
  { icon: ShieldCheck, title: 'ملاحظات قابلة للتطبيق', text: 'أدلة من نصك وتصحيحات جملة بجملة بدل ملاحظات عامة.' },
];

export function LoginPage() {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();

    if (trimmedName.length < 2) {
      setError('أدخل اسماً من حرفين على الأقل');
      return;
    }

    localStorage.setItem('philo-guest-name', trimmedName);
    window.location.assign('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-start lg:items-center justify-center p-4 sm:p-6" dir="rtl">
      <div className="w-full max-w-5xl grid lg:grid-cols-[1.05fr_0.95fr] rounded-2xl overflow-hidden border border-border bg-card shadow-xl animate-scaleIn">
        {/* Brand panel */}
        <div className="hero-panel order-2 lg:order-1 p-8 sm:p-10 flex flex-col justify-between min-h-[320px]">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark size={44} variant="inverse" />
              <LogoWordmark tone="inverse" size="lg" />
            </div>

            <h1 className="mt-8 text-2xl sm:text-3xl font-extrabold leading-snug text-balance">
              اكتب فلسفة أفضل،
              <br />
              بملاحظات دقيقة وواضحة.
            </h1>
            <p className="mt-3 text-sm opacity-90 leading-relaxed max-w-sm">
              منصة مغربية لتصحيح المقالات الفلسفية للسنة الأولى والثانية باكالوريا، تقرأ إجابتك من صورة أو نص وتشرح لك كيف تتحسن.
            </p>
          </div>

          <ul className="mt-8 space-y-3">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="mt-0.5 w-8 h-8 rounded-lg bg-white/12 border border-white/20 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">{title}</p>
                  <p className="text-xs opacity-80 leading-relaxed">{text}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-8 flex items-center gap-2 text-xs opacity-85">
            <GraduationCap className="w-4 h-4" />
            <span>الأولى باك · الثانية باك · آداب وعلمي</span>
          </div>
        </div>

        {/* Form panel */}
        <div className="order-1 lg:order-2 p-8 sm:p-10 flex flex-col justify-center bg-card">
          <div className="mb-7">
            <span className="eyebrow">
              <Sparkles className="w-3.5 h-3.5" />
              بداية سريعة
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-text-primary">مرحباً بك</h2>
            <p className="mt-1.5 text-sm text-text-muted">
              أدخل اسمك للبدء. لا حاجة إلى حساب أو كلمة سر.
            </p>
          </div>

          <form id="guest-name-form" onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="الاسم"
              type="text"
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError('');
              }}
              error={error}
              placeholder="مثال: بلال فيلو"
              leftIcon={<User className="w-5 h-5" />}
              autoComplete="name"
              autoFocus
              required
            />
            <Button type="submit" fullWidth size="lg" className="w-full">
              دخول إلى الموقع
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-5 text-xs text-text-muted leading-relaxed">
            بالدخول، تُحفظ مقالاتك محلياً في هذا المتصفح لتعود إليها في أي وقت.
          </p>

          <div className="mt-8 pt-5 border-t border-border flex items-center justify-between text-xs text-text-muted">
            <span>المنهجية المغربية</span>
            <span className="badge badge-primary">مجاني للتجربة</span>
          </div>
        </div>
      </div>
    </div>
  );
}
