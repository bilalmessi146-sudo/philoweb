import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Search, Brain, Users, Quote, BookMarked } from 'lucide-react';
import { clsx } from 'clsx';

type Entry = {
  category: 'concept' | 'philosopher' | 'argument';
  title: string;
  text: string;
  refs: string;
  tags: string[];
};

const ENTRIES: Entry[] = [
  {
    category: 'concept',
    title: 'الحرية',
    text: 'قدرة الإنسان على الاختيار والتصرف وفق إرادته، وتطرح إشكال علاقتها بالضرورة والمسؤولية.',
    refs: 'سبينوزا · سارتر · كانط',
    tags: ['الأخلاق', 'الفعل', 'المسؤولية'],
  },
  {
    category: 'concept',
    title: 'الوعي',
    text: 'حضور الذات أمام نفسها وأمام العالم؛ يتأسس على التفكير والتأمل، وتنازعه فرضية اللاوعي.',
    refs: 'ديكارت · فرويد · ماركس',
    tags: ['المعرفة', 'الذات', 'اللاوعي'],
  },
  {
    category: 'concept',
    title: 'الحقيقة',
    text: 'مطابقة القول للواقع أو انسجامه مع ذاته؛ وتُطرح كيقين ومعيار للحكم لا كرأي فردي.',
    refs: 'أفلاطون · كانط · هايدغر',
    tags: ['المعرفة', 'اليقين', 'الصدق'],
  },
  {
    category: 'concept',
    title: 'الدولة',
    text: 'مؤسسة سياسية تنظم العلاقات بين الأفراد بالحق والقانون، وتُبرَّر بالعقد الاجتماعي أو بالمصلحة العامة.',
    refs: 'هوبز · لوك · روسو',
    tags: ['السياسة', 'العقد الاجتماعي', 'المواطنة'],
  },
  {
    category: 'concept',
    title: 'العمل',
    text: 'نشاط واعٍ يحوّل الطبيعة ويصوغ هوية الإنسان؛ لكنه قد يتحول إلى استلاب حين يُفقد معناه.',
    refs: 'هيغل · ماركس · نيتشه',
    tags: ['الاقتصاد', 'الاستلاب', 'الهوية'],
  },
  {
    category: 'concept',
    title: 'العدالة',
    text: 'إعطاء كل ذي حق حقه؛ وتتنوع بين العدالة التوزيعية والتصحيحية والإنصاف الاجتماعي.',
    refs: 'أفلاطون · أرسطو · راولز',
    tags: ['الأخلاق', 'القانون', 'الإنصاف'],
  },
  {
    category: 'philosopher',
    title: 'أفلاطون',
    text: 'صاحب نظرية المثل ومثال الكهف؛ يربط الحقيقة بالعالم العقلي والمعرفة بالتذكر.',
    refs: 'الجمهورية · محاورة فايدون',
    tags: ['المعرفة', 'المثل', 'الكهف'],
  },
  {
    category: 'philosopher',
    title: 'ديكارت',
    text: 'مؤسس الشك المنهجي و«الكوجيتو»؛ يبحث عن يقين أول لا يمكن الشك فيه: أنا أفكر إذن أنا موجود.',
    refs: 'تأملات ميتافيزيقية · مبادئ الفلسفة',
    tags: ['الشك', 'اليقين', 'الذات'],
  },
  {
    category: 'philosopher',
    title: 'كانط',
    text: 'أحدث ثورة كوبرنيكية في المعرفة، وميّز بين الظاهر والشيء في ذاته، وصاغ الأمر القطعي في الأخلاق.',
    refs: 'نقد العقل المحض · أسس ميتافيزيقا الأخلاق',
    tags: ['المعرفة', 'الأخلاق', 'الواجب'],
  },
  {
    category: 'philosopher',
    title: 'سبينوزا',
    text: 'يدافع عن الضرورة والجبرية؛ الحرية عنده وعي بالضرورة لا خروجاً عنها، والأخلاق سعادة العقل.',
    refs: 'الأخلاق · رسالة في اللاهوت والسياسة',
    tags: ['الحرية', 'الضرورة', 'الجبرية'],
  },
  {
    category: 'philosopher',
    title: 'نيتشه',
    text: 'ناقد للأخلاق التقليدية والميتافيزيقا؛ يطرح إرادة القوة و«موت الإله» وإعادة تقييم القيم.',
    refs: 'هكذا تكلم زرادشت · جينيالوجيا الأخلاق',
    tags: ['الأخلاق', 'القيم', 'النقد'],
  },
  {
    category: 'philosopher',
    title: 'سارتر',
    text: 'ممثل الوجودية: الوجود يسبق الماهية، والإنسان مُحكَم بالحرية فلا عذر له إلا المسؤولية.',
    refs: 'الوجود والعدم · الوجودية مذهب إنساني',
    tags: ['الحرية', 'المسؤولية', 'الوجودية'],
  },
  {
    category: 'argument',
    title: 'الحجة الجدلية',
    text: 'بناء حجاجي يعرض الأطروحة ونقيضها ثم يتجاوزهما إلى موقف مركّب، مناسب للمناقشة الفلسفية.',
    refs: 'الأطروحة · النقيض · التركيب',
    tags: ['المناقشة', 'الحجاج', 'الجدل'],
  },
  {
    category: 'argument',
    title: 'الحجة السببية',
    text: 'إثبات نتيجة عبر ربطها بسببها، بشرط ثبوت العلاقة وعدم وجود سبب بديل يفسّر الظاهرة.',
    refs: 'السبب · النتيجة · الشرط',
    tags: ['التحليل', 'الاستدلال', 'السببية'],
  },
  {
    category: 'argument',
    title: 'حجة المثال',
    text: 'توظيف مثال واقعي أو تاريخي لتقريب الفكرة ودعمها، بشرط أن يكون دقيقاً وذا صلة مباشرة.',
    refs: 'المثال · الحالة · الشاهد',
    tags: ['الأمثلة', 'الدليل', 'التوضيح'],
  },
  {
    category: 'argument',
    title: 'البرهان بالخلف',
    text: 'افتراض صدق نقيض المطلوب ثم إظهار استحالته، فيثبت المطلوب بالضرورة المنطقية.',
    refs: 'الافتراض · التناقض · الاستحالة',
    tags: ['البرهان', 'المنطق', 'النقد'],
  },
];

const GROUPS = [
  { key: 'all', label: 'الكل', icon: BookMarked },
  { key: 'concept', label: 'المفاهيم', icon: Brain },
  { key: 'philosopher', label: 'الفلاسفة', icon: Users },
  { key: 'argument', label: 'الحجج', icon: Quote },
] as const;

type GroupKey = (typeof GROUPS)[number]['key'];

export function KnowledgeBasePage() {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupKey>('all');

  const entries = useMemo(() => {
    const needle = query.trim();
    return ENTRIES.filter((entry) => {
      if (group !== 'all' && entry.category !== group) return false;
      if (!needle) return true;
      return [entry.title, entry.text, entry.refs, ...entry.tags].join(' ').includes(needle);
    });
  }, [query, group]);

  return (
    <div className="main-content max-w-6xl" dir="rtl">
      <header className="mb-8">
        <span className="eyebrow">
          <BookMarked className="w-3.5 h-3.5" />
          مرجع سريع
        </span>
        <h1 className="mt-4 text-3xl font-extrabold">قاعدة المعرفة</h1>
        <p className="mt-2 max-w-2xl text-text-muted">
          مفاهيم وفلاسفة وحجج تحتاجها في تحليل المقال الفلسفي، مع مرجعيات مختصرة تساعدك على الاستشهاد بدقة.
        </p>
      </header>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="البحث"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث عن مفهوم، فيلسوف، أو حجة..."
            leftIcon={<Search className="w-5 h-5" />}
          />
        </div>
        <div className="flex flex-wrap gap-2 pb-0.5">
          {GROUPS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setGroup(key)}
              className={clsx('chip', group === key && 'chip-active')}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {entries.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Search className="mx-auto mb-3 h-10 w-10 text-text-muted" />
            <h3 className="text-lg font-semibold">لا توجد نتائج</h3>
            <p className="mt-1 text-sm text-text-muted">جرّب كلمة أخرى مثل «الحرية» أو «كانط» أو «الحجة».</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {entries.map((entry) => (
            <Card key={`${entry.category}-${entry.title}`} hoverable>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{entry.title}</CardTitle>
                  <span className="badge badge-primary">
                    {entry.category === 'concept' ? 'مفهوم' : entry.category === 'philosopher' ? 'فيلسوف' : 'حجة'}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-text-secondary">{entry.text}</p>
                <p className="mt-3 text-xs font-semibold text-primary">{entry.refs}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <span key={tag} className="badge badge-neutral text-[10px]">{tag}</span>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-text-muted">
        {entries.length} مدخلة معروضة · راجع المرجع الأصلي قبل الاقتباس الحرفي.
      </p>
    </div>
  );
}
