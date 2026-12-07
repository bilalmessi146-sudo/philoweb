import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Lightbulb, Scale, PenTool, CheckCircle, ListChecks, AlertTriangle, ArrowLeft } from 'lucide-react';
import { LevelTabs } from '../components/LevelTabs';
import { getCurriculum } from '../data/curriculum';
import { storedLevel } from '../constants/curriculum';
import type { GradeLevel } from '../types';

const STEP_ICONS = [Lightbulb, Scale, PenTool, CheckCircle];

const GRID = [
  { label: 'الفهم', value: 4, note: 'استيعاب السؤال والمفاهيم' },
  { label: 'التحليل', value: 5, note: 'تفكيك العناصر والحجاج' },
  { label: 'المناقشة', value: 5, note: 'النقد والموقف الشخصي' },
  { label: 'التركيب', value: 3, note: 'الانسجام والنتيجة' },
  { label: 'الجوانب الشكلية', value: 3, note: 'اللغة والعرض والوثائق' },
];

const MISTAKES = [
  'الاكتفاء بتلخيص درس أو نص دون إشكالية واضحة.',
  'سرد المواقف دون مقارنتها أو نقدها.',
  'استعمال مفاهيم عامة دون تعريف دقيق.',
  'إهمال المقدمة أو الخاتمة، أو كتابتهما بشكل آلي.',
  'الخروج عن المطلوب في تحليل النص أو شرح الاقتباس.',
];

export function MethodologyPage() {
  const [level, setLevel] = useState<GradeLevel>(() => storedLevel());
  const curriculum = getCurriculum(level);
  const methodology = curriculum.methodology;
  const steps = methodology.steps.map((step, index) => ({
    icon: STEP_ICONS[index % STEP_ICONS.length],
    ...step,
  }));

  return (
    <div className="main-content max-w-6xl" dir="rtl">
      <header className="mb-8">
        <span className="eyebrow">
          <ListChecks className="w-3.5 h-3.5" />
          دليل عملي
        </span>
        <h1 className="mt-4 text-3xl font-extrabold">المنهجية الفلسفية</h1>
        <p className="mt-2 max-w-2xl text-text-muted">
          خطوات الكتابة الفلسفية وفق منهجية {curriculum.label} في المغرب، من فهم السؤال إلى الخاتمة،
          مع شبكة التنقيط الرسمية.
        </p>
        <div className="mt-4">
          <LevelTabs value={level} onChange={setLevel} />
        </div>
        <p className="mt-4 max-w-3xl rounded-xl border border-primary/15 bg-primary/5 p-4 text-sm leading-relaxed text-text-secondary">
          {methodology.intro}
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        {steps.map(({ icon: Icon, title, subtitle, text, bullets }, index) => (
          <Card key={title} hoverable>
            <CardHeader>
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold text-primary">الخطوة {index + 1}</p>
                  <CardTitle className="mt-0.5">{title}</CardTitle>
                  <p className="mt-0.5 text-xs text-text-muted">{subtitle}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-text-secondary">{text}</p>
              <ul className="mt-3 space-y-1.5">
                {bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2 text-xs text-text-muted">
                    <ArrowLeft className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-primary" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-primary" />
              شبكة التنقيط (20)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {GRID.map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-semibold text-text-primary">{item.label}</span>
                  <span className="text-text-muted">{item.value} نقاط</span>
                </div>
                <div className="progress-bar">
                  <div className="progress-fill progress-fill-good" style={{ width: `${(item.value / 20) * 100}%` }} />
                </div>
                <p className="mt-1 text-xs text-text-muted">{item.note}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              أخطاء شائعة تجنّبها
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {MISTAKES.map((mistake) => (
                <li key={mistake} className="flex items-start gap-2 text-sm text-text-secondary">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-warning" />
                  <span>{mistake}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 rounded-lg border border-primary/15 bg-primary/5 p-3">
              <p className="text-xs font-bold text-primary">نصائح خاصة بـ{curriculum.label}</p>
              <ul className="mt-2 list-disc space-y-1 pr-4 text-xs leading-relaxed text-text-secondary">
                {methodology.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
