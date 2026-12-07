import React, { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/Input';
import { LogoMark, LogoWordmark } from '../components/brand/Logo';
import { GraduationCap, Sparkles, ShieldCheck, ScanText, User, ArrowLeft } from 'lucide-react';
import { clsx } from 'clsx';
import {
  GRADE_LEVELS,
  STREAMS_BY_LEVEL,
  saveProfile,
} from '../constants/curriculum';
import type { AcademicStream, GradeLevel } from '../types';

const HIGHLIGHTS = [
  { icon: ScanText, title: 'اقرأ مقالك من صورة', text: 'صوّر ورقتك بخط اليد وسيستخرج النظام النص ثم يصححه.' },
  { icon: Sparkles, title: 'تصحيح وفق المنهجية', text: 'مقدمة، تحليل، مناقشة، تركيب، وشبكة تنقيط مغربية رسمية.' },
  { icon: ShieldCheck, title: 'ملاحظات قابلة للتطبيق', text: 'أدلة من نصك وتصحيحات جملة بجملة بدل ملاحظات عامة.' },
];

export function LoginPage() {
  const [name, setName] = useState('');
  const [level, setLevel] = useState<GradeLevel | ''>('');
  const [stream, setStream] = useState<AcademicStream | ''>('');
  const [nameError, setNameError] = useState('');
  const [levelError, setLevelError] = useState('');
  const [streamError, setStreamError] = useState('');

  const streamOptions = level ? STREAMS_BY_LEVEL[level] : [];

  const chooseLevel = (value: GradeLevel) => {
    setLevel(value);
    setStream(STREAMS_BY_LEVEL[value][0].value);
    setLevelError('');
    setStreamError('');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    let hasError = false;

    if (trimmedName.length < 2) {
      setNameError('أدخل اسماً من حرفين على الأقل');
      hasError = true;
    }
    if (!level) {
      setLevelError('اختر مستواك الدراسي');
      hasError = true;
    }
    if (!stream) {
      setStreamError('اختر شعبتك');
      hasError = true;
    }
    if (hasError || !level || !stream) return;

    localStorage.setItem('philo-guest-name', trimmedName);
    saveProfile(level, stream);
    window.location.assign('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-start lg:items-center justify-center p-4 sm:p-6" dir="rtl">
      <div className="w-full max-w-5xl grid lg:grid-cols-[1.05fr_0.95fr] rounded-2xl overflow-hidden border border-border bg-card shadow-xl animate-scaleIn">
        {/* Brand panel */}
        <div className="hero-panel order-2 lg:order-1 p-8 sm:p-10 flex flex-col justify-between min-h-[320px]">
          <div>
            <div className="flex flex-wrap items-center gap-4">
              <span className="brand-halo">
                <span className="brand-ring">
                  <LogoMark size={72} variant="inverse" />
                </span>
              </span>
              <LogoWordmark tone="inverse" size="xl" />
            </div>

            <h1 className="mt-8 text-2xl sm:text-3xl font-extrabold leading-snug text-balance">
              اكتب فلسفة أفضل،
              <br />
              بملاحظات دقيقة وواضحة.
            </h1>
            <p className="mt-3 text-sm opacity-90 leading-relaxed max-w-sm">
              منصة مغربية لتصحيح المقالات الفلسفية للجذع المشترك والأولى والثانية باكالوريا،
              تقرأ إجابتك من صورة أو نص وتشرح لك كيف تتحسن.
            </p>

            <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
              {['تصحيح فوري', 'منهجية مغربية', 'مجاني'].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1"
                >
                  {item}
                </span>
              ))}
            </div>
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
            <span>الجذع المشترك · الأولى باك · الثانية باك</span>
          </div>
        </div>

        {/* Form panel */}
        <div className="order-1 lg:order-2 p-8 sm:p-10 flex flex-col justify-center bg-card">
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <span className="brand-ring">
              <LogoMark size={46} />
            </span>
            <LogoWordmark size="md" />
          </div>

          <div className="mb-7">
            <span className="eyebrow">
              <Sparkles className="w-3.5 h-3.5" />
              بداية سريعة
            </span>
            <h2 className="mt-4 text-2xl font-extrabold text-text-primary">مرحباً بك</h2>
            <p className="mt-1.5 text-sm text-text-muted">
              أدخل اسمك ثم اختر مستواك. لا حاجة إلى حساب أو كلمة سر.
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
                if (nameError) setNameError('');
              }}
              error={nameError}
              placeholder="مثال: بلال فيلو"
              leftIcon={<User className="w-5 h-5" />}
              autoComplete="name"
              autoFocus
              required
            />

            <div>
              <p className="label">المستوى الدراسي</p>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="اختيار المستوى الدراسي">
                {GRADE_LEVELS.map((item) => {
                  const active = level === item.value;
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => chooseLevel(item.value)}
                      aria-pressed={active}
                      className={clsx(
                        'rounded-xl border px-2 py-3 text-center transition-colors',
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-card text-text-secondary hover:border-primary/40',
                      )}
                    >
                      <span className="block text-sm font-bold">{item.label}</span>
                      <span className="mt-0.5 block text-[11px] opacity-75">{item.short}</span>
                    </button>
                  );
                })}
              </div>
              {levelError && <p role="alert" className="mt-1 text-xs text-error">{levelError}</p>}
            </div>

            <Select
              label="الشعبة"
              name="academicStream"
              value={stream}
              onChange={(event) => {
                setStream(event.target.value as AcademicStream);
                setStreamError('');
              }}
              error={streamError}
              options={streamOptions}
              placeholder={level ? 'اختر شعبتك' : 'اختر المستوى أولاً'}
              disabled={!level}
              required
            />

            <Button type="submit" fullWidth size="lg" className="w-full btn-shine">
              دخول إلى الموقع
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </form>

          <p className="mt-5 text-xs text-text-muted leading-relaxed">
            سيُعتمد مستواك في كل الدروس والمفاهيم والتصحيحات. يمكنك تغييره لاحقاً من
            الإعدادات، وتُحفظ مقالاتك محلياً في هذا المتصفح.
          </p>

          <div className="mt-8 pt-5 border-t border-border flex items-center justify-between text-xs text-text-muted">
            <span>المنهجية المغربية</span>
            <span className="badge badge-primary">مجاني للتجربة</span>
          </div>

          <p className="mt-6 text-center text-[11px] font-medium text-text-muted">
            Developed by Bilal —{' '}
            <span className="font-bold tracking-[0.12em] text-text-secondary">BILAL BOUDABIA</span>
          </p>
        </div>
      </div>
    </div>
  );
}
