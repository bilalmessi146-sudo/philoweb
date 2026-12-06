import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Lightbulb, Scale, PenTool, CheckCircle, ListChecks, AlertTriangle, ArrowLeft } from 'lucide-react';

const STEPS = [
  {
    icon: Lightbulb,
    title: 'المقدمة',
    subtitle: 'تأطير الإشكال',
    text: 'انطلق من ملاحظة أو مثال يثير الموضوع، ثم صغ الإشكالية في سؤال واضح، وأعلن عن مسار بحثك.',
    bullets: ['تجنّب السرد التاريخي', 'حدّد المفاهيم الأساسية', 'اطرح مفارقة أو تناقضاً'],
  },
  {
    icon: Scale,
    title: 'التحليل',
    subtitle: 'تفكيك المفاهيم',
    text: 'حلّل مفهوم السؤال إلى عناصره، وبيّن العلاقات بينها، ثم اعرض أطروحة مدعومة بحجج ومرجعيات.',
    bullets: ['عرّف المفهوم بدقة', 'وظّف حججاً فلسفية', 'استشهد بأمثلة من الواقع'],
  },
  {
    icon: PenTool,
    title: 'المناقشة',
    subtitle: 'الموقف النقدي',
    text: 'وازن بين الأطروحة ونقيضها، واختبر حدود كل موقف، ثم ابنِ موقفاً شخصياً مبرراً لا مجرد تلخيص.',
    bullets: ['اعرض نقيض الأطروحة', 'انقد الحجج لا الأشخاص', 'برّر موقفك بالدليل'],
  },
  {
    icon: CheckCircle,
    title: 'التركيب والخاتمة',
    subtitle: 'حصيلة المقال',
    text: 'اجمع خيوط التحليل والمناقشة في نتيجة واضحة تجيب عن الإشكالية، ثم افتح أفقاً جديداً للتأمل.',
    bullets: ['أجب عن السؤال مباشرة', 'لا تُضف أفكاراً جديدة', 'اختم بسؤال أو امتداد'],
  },
];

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
  return (
    <div className="main-content max-w-6xl" dir="rtl">
      <header className="mb-8">
        <span className="eyebrow">
          <ListChecks className="w-3.5 h-3.5" />
          دليل عملي
        </span>
        <h1 className="mt-4 text-3xl font-extrabold">المنهجية الفلسفية</h1>
        <p className="mt-2 max-w-2xl text-text-muted">
          خطوات كتابة مقال متكامل وفق منهجية البكالوريا المغربية، من تأطير الإشكال إلى الخاتمة، مع شبكة التنقيط الرسمية.
        </p>
      </header>

      <div className="grid gap-5 md:grid-cols-2">
        {STEPS.map(({ icon: Icon, title, subtitle, text, bullets }, index) => (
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
            <p className="mt-5 rounded-lg border border-primary/15 bg-primary/5 p-3 text-xs text-text-secondary">
              نصيحة: اكتب مسودة أولى دون توقف، ثم راجعها على ضوء شبكة التنقيط قبل الإرسال للتصحيح.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
