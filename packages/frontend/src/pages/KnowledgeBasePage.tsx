import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { ProfileLevelBar } from '../components/ProfileLevelBar';
import { getCurriculum } from '../data/curriculum';
import { storedLevel } from '../constants/curriculum';
import { Search, Brain, Users, Quote, BookMarked, BookOpen, ArrowLeft } from 'lucide-react';
import { clsx } from 'clsx';
import type { GradeLevel } from '../types';

type Entry = {
  category: 'concept' | 'philosopher' | 'argument';
  level: GradeLevel;
  title: string;
  text: string;
  refs: string;
  tags: string[];
};

const ENTRIES: Entry[] = [
  {
    category: 'concept',
    level: 'TC',
    title: 'الفلسفة',
    text: 'بحث عقلي نقدي في أسئلة الوجود والمعرفة والقيم، يطلب التعليل والبرهان بدل الاكتفاء بالرأي الجاهز.',
    refs: 'سقراط · أفلاطون · أرسطو',
    tags: ['مدخل', 'التساؤل', 'النقد'],
  },
  {
    category: 'concept',
    level: 'TC',
    title: 'الأسطورة واللوغوس',
    text: 'الأسطورة تفسير خيالي للظواهر بالآلهة، واللوغوس تفسير عقلي سببي؛ وبهما يُفهم انتقال الفكر اليوناني إلى الفلسفة.',
    refs: 'طاليس · هرقليطس',
    tags: ['النشأة', 'العقل', 'التفسير'],
  },
  {
    category: 'concept',
    level: 'TC',
    title: 'الدهشة',
    text: 'انفعال الإنسان أمام غرابة الوجود، وتُعدّ أحد مصادر التفلسف إلى جانب الشك والحالات الحدية.',
    refs: 'أرسطو · كارل ياسبرز',
    tags: ['التفلسف', 'التساؤل', 'المعنى'],
  },
  {
    category: 'concept',
    level: 'TC',
    title: 'الطبيعة والثقافة',
    text: 'الطبيعة ما يحكمه القانون البيولوجي، والثقافة ما ينتجه الإنسان من قواعد ورموز ومؤسسات.',
    refs: 'كاسيرر · ليفي-ستروس',
    tags: ['الإنسان', 'الرمز', 'التنشئة'],
  },
  {
    category: 'concept',
    level: 'TC',
    title: 'المؤسسة',
    text: 'نظام اجتماعي منظم كالأسرة والمدرسة والدولة، يضبط العلاقات وينقل القيم ويضمن استمرار المجتمع.',
    refs: 'دوركهايم · فوكو · بورديو',
    tags: ['المجتمع', 'التنظيم', 'السلطة'],
  },
  {
    category: 'concept',
    level: 'TC',
    title: 'القيم',
    text: 'معايير توجّه الحكم والسلوك: معرفية كالحقيقة، وأخلاقية كالخير، وجمالية كالجمال.',
    refs: 'أفلاطون · كانط · نيتشه',
    tags: ['الأخلاق', 'الجمال', 'النسبية'],
  },
  {
    category: 'philosopher',
    level: 'TC',
    title: 'طاليس',
    text: 'أول فيلسوف طبيعي في ميليتوس؛ اعتبر الماء أصل الأشياء، فبدأ البحث عن علة طبيعية بدل التفسير الأسطوري.',
    refs: 'فلسفة الطبيعة · مدرسة ميليتوس',
    tags: ['النشأة', 'العلة', 'الطبيعة'],
  },
  {
    category: 'philosopher',
    level: 'TC',
    title: 'سقراط',
    text: 'فيلسوف السؤال والحوار؛ ربط الفلسفة بالاعتراف بالجهل ومراجعة الأفكار، ورفض كتابة تعاليمه.',
    refs: 'محاورات أفلاطون · دفاع سقراط',
    tags: ['الحوار', 'النقد', 'الجهل'],
  },
  {
    category: 'argument',
    level: 'TC',
    title: 'المفارقة',
    text: 'جمع بين فكرتين متعارضتين ظاهرياً لتحريك التفكير وكشف حدود الرأي السائد.',
    refs: 'الظاهر · المضمر · السؤال',
    tags: ['الإشكال', 'التفكير', 'الحجاج'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'الرغبة',
    text: 'ميل نفسي وجسدي نحو موضوع أو حالة يشعر الإنسان بنقصه إليها، وتتراوح بين الطبيعة والثقافة.',
    refs: 'سبينوزا · هيغل · فرويد',
    tags: ['النفس', 'الإشباع', 'الاعتراف'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'اللاوعي',
    text: 'منطقة نفسية مؤثرة في السلوك دون حضور مباشر، تظهر في الأحلام والأعراض والزلات.',
    refs: 'فرويد · التحليل النفسي',
    tags: ['النفس', 'الكبت', 'الدافع'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'التقنية',
    text: 'تطبيق معرفي وأدوات لتحويل الواقع؛ ليست محايدة تماماً لأنها تعيد تشكيل علاقة الإنسان بالعالم.',
    refs: 'هايدغر · إليول · ماركوز',
    tags: ['العلم', 'الأدوات', 'المسؤولية'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'الشغل',
    text: 'نشاط واعٍ منظم يحوّل الطبيعة ويخلق قيماً؛ قد يكون مصدراً للكرامة أو للاستلاب.',
    refs: 'هيغل · ماركس',
    tags: ['العمل', 'الاستلاب', 'الهوية'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'التبادل',
    text: 'عملية اجتماعية لتبادل المنتجات والخدمات والرموز، تتضمن المنفعة والاعتراف والعلاقة الاجتماعية.',
    refs: 'ماوس · ماركس · بودريار',
    tags: ['الاقتصاد', 'الهدية', 'الاستهلاك'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'الفن',
    text: 'إبداع إنساني ينتج أعمالاً تعبيرية عن الجمال والتجربة الإنسانية، بين المحاكاة والإبداع.',
    refs: 'أرسطو · كانط · هيغل',
    tags: ['الجمال', 'الإبداع', 'المحاكاة'],
  },
  {
    category: 'concept',
    level: '1BAC',
    title: 'المجتمع',
    text: 'جماعة بشرية منظمة بعلاقات وثقافة ومؤسسات مشتركة، تتأرجح بين التعاقد والبنية السابقة للفرد.',
    refs: 'روسو · دوركهايم · ماركس',
    tags: ['التعاقد', 'البنية', 'الاندماج'],
  },
  {
    category: 'philosopher',
    level: '1BAC',
    title: 'فرويد',
    text: 'مؤسس التحليل النفسي؛ قسّم النفس إلى الهو والأنا والأنا الأعلى، وأكد دور اللاوعي والرغبة.',
    refs: 'تفسير الأحلام · الأنا والهو',
    tags: ['اللاوعي', 'الرغبة', 'الكبت'],
  },
  {
    category: 'philosopher',
    level: '1BAC',
    title: 'هيغل',
    text: 'صاحب الجدل التاريخي؛ يرى أن الوعي يتشكل عبر العمل والاعتراف، وأن التاريخ حركة للروح.',
    refs: 'فينومينولوجيا الروح',
    tags: ['الاعتراف', 'العمل', 'التاريخ'],
  },
  {
    category: 'argument',
    level: '1BAC',
    title: 'المقارنة',
    text: 'عرض موقفين أو مفهومين مع بيان أوجه التشابه والاختلاف، ثم الحكم عليهما بمعيار واضح.',
    refs: 'التشابه · الاختلاف · المعيار',
    tags: ['المنهج', 'التحليل', 'الحكم'],
  },
  {
    category: 'concept',
    level: '2BAC',
    title: 'الحرية',
    text: 'قدرة الإنسان على الاختيار والتصرف وفق إرادته، وتطرح إشكال علاقتها بالضرورة والمسؤولية.',
    refs: 'سبينوزا · سارتر · كانط',
    tags: ['الأخلاق', 'الفعل', 'المسؤولية'],
  },
  {
    category: 'concept',
    level: '2BAC',
    title: 'الوعي',
    text: 'حضور الذات أمام نفسها وأمام العالم؛ يتأسس على التفكير والتأمل، وتنازعه فرضية اللاوعي.',
    refs: 'ديكارت · فرويد · ماركس',
    tags: ['المعرفة', 'الذات', 'اللاوعي'],
  },
  {
    category: 'concept',
    level: '2BAC',
    title: 'الحقيقة',
    text: 'مطابقة القول للواقع أو انسجامه مع ذاته؛ وتُطرح كيقين ومعيار للحكم لا كرأي فردي.',
    refs: 'أفلاطون · كانط · هايدغر',
    tags: ['المعرفة', 'اليقين', 'الصدق'],
  },
  {
    category: 'concept',
    level: '2BAC',
    title: 'الدولة',
    text: 'مؤسسة سياسية تنظم العلاقات بين الأفراد بالحق والقانون، وتُبرَّر بالعقد الاجتماعي أو بالمصلحة العامة.',
    refs: 'هوبز · لوك · روسو',
    tags: ['السياسة', 'العقد الاجتماعي', 'المواطنة'],
  },
  {
    category: 'concept',
    level: '2BAC',
    title: 'العمل',
    text: 'نشاط واعٍ يحوّل الطبيعة ويصوغ هوية الإنسان؛ لكنه قد يتحول إلى استلاب حين يُفقد معناه.',
    refs: 'هيغل · ماركس · نيتشه',
    tags: ['الاقتصاد', 'الاستلاب', 'الهوية'],
  },
  {
    category: 'concept',
    level: '2BAC',
    title: 'العدالة',
    text: 'إعطاء كل ذي حق حقه؛ وتتنوع بين العدالة التوزيعية والتصحيحية والإنصاف الاجتماعي.',
    refs: 'أفلاطون · أرسطو · راولز',
    tags: ['الأخلاق', 'القانون', 'الإنصاف'],
  },
  {
    category: 'philosopher',
    level: '2BAC',
    title: 'أفلاطون',
    text: 'صاحب نظرية المثل ومثال الكهف؛ يربط الحقيقة بالعالم العقلي والمعرفة بالتذكر.',
    refs: 'الجمهورية · محاورة فايدون',
    tags: ['المعرفة', 'المثل', 'الكهف'],
  },
  {
    category: 'philosopher',
    level: '2BAC',
    title: 'ديكارت',
    text: 'مؤسس الشك المنهجي و«الكوجيتو»؛ يبحث عن يقين أول لا يمكن الشك فيه: أنا أفكر إذن أنا موجود.',
    refs: 'تأملات ميتافيزيقية · مبادئ الفلسفة',
    tags: ['الشك', 'اليقين', 'الذات'],
  },
  {
    category: 'philosopher',
    level: '2BAC',
    title: 'كانط',
    text: 'أحدث ثورة كوبرنيكية في المعرفة، وميّز بين الظاهر والشيء في ذاته، وصاغ الأمر القطعي في الأخلاق.',
    refs: 'نقد العقل المحض · أسس ميتافيزيقا الأخلاق',
    tags: ['المعرفة', 'الأخلاق', 'الواجب'],
  },
  {
    category: 'philosopher',
    level: '2BAC',
    title: 'سبينوزا',
    text: 'يدافع عن الضرورة والجبرية؛ الحرية عنده وعي بالضرورة لا خروجاً عنها، والأخلاق سعادة العقل.',
    refs: 'الأخلاق · رسالة في اللاهوت والسياسة',
    tags: ['الحرية', 'الضرورة', 'الجبرية'],
  },
  {
    category: 'philosopher',
    level: '2BAC',
    title: 'نيتشه',
    text: 'ناقد للأخلاق التقليدية والميتافيزيقا؛ يطرح إرادة القوة و«موت الإله» وإعادة تقييم القيم.',
    refs: 'هكذا تكلم زرادشت · جينيالوجيا الأخلاق',
    tags: ['الأخلاق', 'القيم', 'النقد'],
  },
  {
    category: 'philosopher',
    level: '2BAC',
    title: 'سارتر',
    text: 'ممثل الوجودية: الوجود يسبق الماهية، والإنسان مُحكَم بالحرية فلا عذر له إلا المسؤولية.',
    refs: 'الوجود والعدم · الوجودية مذهب إنساني',
    tags: ['الحرية', 'المسؤولية', 'الوجودية'],
  },
  {
    category: 'argument',
    level: '2BAC',
    title: 'الحجة الجدلية',
    text: 'بناء حجاجي يعرض الأطروحة ونقيضها ثم يتجاوزهما إلى موقف مركّب، مناسب للمناقشة الفلسفية.',
    refs: 'الأطروحة · النقيض · التركيب',
    tags: ['المناقشة', 'الحجاج', 'الجدل'],
  },
  {
    category: 'argument',
    level: '2BAC',
    title: 'الحجة السببية',
    text: 'إثبات نتيجة عبر ربطها بسببها، بشرط ثبوت العلاقة وعدم وجود سبب بديل يفسّر الظاهرة.',
    refs: 'السبب · النتيجة · الشرط',
    tags: ['التحليل', 'الاستدلال', 'السببية'],
  },
  {
    category: 'argument',
    level: '2BAC',
    title: 'حجة المثال',
    text: 'توظيف مثال واقعي أو تاريخي لتقريب الفكرة ودعمها، بشرط أن يكون دقيقاً وذا صلة مباشرة.',
    refs: 'المثال · الحالة · الشاهد',
    tags: ['الأمثلة', 'الدليل', 'التوضيح'],
  },
  {
    category: 'argument',
    level: '2BAC',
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
  const level = storedLevel();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupKey>('all');
  const curriculum = getCurriculum(level);
  const [ownerCards, setOwnerCards] = useState<Array<{ id: string; title: string; text: string; levels: string[] }>>([]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/knowledge', { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { entries?: Array<Record<string, unknown>> } | null) => {
        if (cancelled || !data?.entries) return;
        const cards = data.entries
          .filter((entry) => entry.source === 'owner')
          .map((entry) => ({
            id: String(entry.id ?? ''),
            title: String(entry.title_ar ?? entry.title ?? ''),
            text: String(entry.content_ar ?? entry.content ?? ''),
            levels: Array.isArray(entry.academic_streams) ? (entry.academic_streams as string[]) : [],
          }));
        setOwnerCards(cards);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleOwnerCards = useMemo(() => {
    const needle = query.trim();
    return ownerCards.filter((card) => {
      if (card.levels.length > 0 && !card.levels.includes(level)) return false;
      if (!needle) return true;
      return `${card.title} ${card.text}`.includes(needle);
    });
  }, [ownerCards, query, level]);

  const entries = useMemo(() => {
    const needle = query.trim();
    return ENTRIES.filter((entry) => {
      if (entry.level !== level) return false;
      if (group !== 'all' && entry.category !== group) return false;
      if (!needle) return true;
      return [entry.title, entry.text, entry.refs, ...entry.tags].join(' ').includes(needle);
    });
  }, [query, group, level]);

  return (
    <div className="main-content max-w-6xl" dir="rtl">
      <header className="mb-8">
        <span className="eyebrow">
          <BookMarked className="w-3.5 h-3.5" />
          مرجع سريع
        </span>
        <h1 className="mt-4 text-3xl font-extrabold">قاعدة المعرفة</h1>
        <p className="mt-2 max-w-2xl text-text-muted">
          مفاهيم وفلاسفة وحجج خاصة بمستواك، مع دروس مجزوءاتك ومرجعيات مختصرة تساعدك على الاستشهاد بدقة.
        </p>
      </header>

      <div className="mb-6 space-y-4">
        <ProfileLevelBar />
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="h-5 w-5 text-primary" />
                دروس {curriculum.label}
              </CardTitle>
              <Link
                to="/curriculum"
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                فتح المجزوءات كاملة
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {curriculum.modules.map((module) => (
              <div key={module.id}>
                <p className="text-sm font-semibold">{module.title}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {module.lessons.map((lesson) => (
                    <Link
                      key={lesson.id}
                      to={`/curriculum?lesson=${lesson.id}`}
                      className="badge badge-neutral text-[11px] transition-colors hover:border-primary hover:text-primary"
                    >
                      {lesson.title}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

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

      {visibleOwnerCards.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-text-primary">
            <BookMarked className="h-5 w-5 text-primary" />
            بطاقات أضافها الأستاذ
          </h2>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleOwnerCards.map((card) => (
              <Card key={card.id} hoverable>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{card.title}</CardTitle>
                    <span className="badge badge-primary">إضافة</span>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-text-secondary">{card.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}

      {entries.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Search className="mx-auto mb-3 h-10 w-10 text-text-muted" />
            <h3 className="text-lg font-semibold">لا توجد نتائج في {curriculum.label}</h3>
            <p className="mt-1 text-sm text-text-muted">
              جرّب كلمة أخرى مثل «الحرية» أو «كانط»، أو بدّل المستوى لرؤية مفاهيم مستوى آخر.
            </p>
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
        {entries.length} مدخلة في {curriculum.label} · راجع المرجع الأصلي قبل الاقتباس الحرفي.
      </p>
    </div>
  );
}
