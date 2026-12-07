import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Layers,
  Search,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { LevelTabs } from '../components/LevelTabs';
import { curriculumStats, getCurriculum } from '../data/curriculum';
import { storedLevel } from '../constants/curriculum';
import type { GradeLevel } from '../types';

function initialLevelFromUrl(value: string | null): GradeLevel {
  if (value === 'TC' || value === '1BAC' || value === '2BAC') return value;
  return storedLevel();
}

export function CurriculumPage() {
  const [searchParams] = useSearchParams();
  const [level, setLevel] = useState<GradeLevel>(() => initialLevelFromUrl(searchParams.get('level')));
  const [query, setQuery] = useState('');
  const [openLesson, setOpenLesson] = useState<string | null>(() => searchParams.get('lesson'));

  const curriculum = getCurriculum(level);
  const stats = curriculumStats(level);
  const needle = query.trim();

  const modules = useMemo(() => {
    if (!needle) return curriculum.modules;
    return curriculum.modules
      .map((module) => ({
        ...module,
        lessons: module.lessons.filter((lesson) => {
          const haystack = [
            lesson.title,
            lesson.definition,
            lesson.problem,
            ...lesson.ideas.flatMap((idea) => [
              idea.thesis,
              idea.philosopher,
              idea.explanation,
              idea.pro,
              idea.con,
            ]),
          ].join(' ');
          return haystack.includes(needle);
        }),
      }))
      .filter((module) => module.lessons.length > 0);
  }, [curriculum, needle]);

  const changeLevel = (next: GradeLevel) => {
    setLevel(next);
    setOpenLesson(null);
  };

  return (
    <div className="main-content max-w-6xl" dir="rtl">
      <header className="mb-8">
        <span className="eyebrow">
          <BookMarked className="h-3.5 w-3.5" />
          المقرر المغربي
        </span>
        <h1 className="mt-4 text-3xl font-extrabold">الدروس والمجزوءات</h1>
        <p className="mt-2 max-w-2xl text-text-muted">
          كل مستوى له مجزوءاته ودروسه الخاصة. افتح الدرس لتقرأ تعريفه وإشكاله، ثم أفكار الفلاسفة
          مع ما يدعم كل فكرة وما يعارضها.
        </p>
      </header>

      <div className="mb-6 flex flex-col gap-4">
        <LevelTabs value={level} onChange={changeLevel} />
        <div className="rounded-xl border border-primary/15 bg-primary/5 p-4">
          <p className="text-sm font-bold text-primary">{curriculum.label}</p>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">{curriculum.description}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: 'مجزوءات', value: stats.modules, icon: Layers },
            { label: 'دروس', value: stats.lessons, icon: BookOpen },
            { label: 'أفكار ومواقف', value: stats.ideas, icon: Sparkles },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-lg font-bold leading-none">{value}</p>
                <p className="mt-1 text-xs text-text-muted">{label}</p>
              </div>
            </div>
          ))}
        </div>
        <Input
          label="ابحث في دروس مستواك"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="مثال: الحرية، فرويد، الوعي، الدولة..."
          leftIcon={<Search className="h-5 w-5" />}
        />
      </div>

      {modules.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Search className="mx-auto mb-3 h-10 w-10 text-text-muted" />
            <h3 className="text-lg font-semibold">لا توجد نتائج في هذا المستوى</h3>
            <p className="mt-1 text-sm text-text-muted">
              جرّب كلمة أخرى، أو بدّل المستوى لرؤية دروس مستوى آخر.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {modules.map((module) => (
            <Card key={module.id} className="overflow-hidden">
              <CardHeader className="border-b border-border pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-primary">{module.subtitle}</p>
                    <CardTitle className="mt-1 text-xl">{module.title}</CardTitle>
                  </div>
                  <span className="badge badge-primary">{module.lessons.length} دروس</span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-text-secondary">{module.intro}</p>
              </CardHeader>
              <CardContent>
                <div className="divide-y divide-border">
                  {module.lessons.map((lesson, index) => {
                    const expanded = Boolean(needle) || openLesson === lesson.id;
                    const panelId = `lesson-panel-${lesson.id}`;
                    return (
                      <div key={lesson.id} className="py-3 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => setOpenLesson(expanded && !needle ? null : lesson.id)}
                          className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-right transition-colors hover:bg-tertiary"
                          aria-expanded={expanded}
                          aria-controls={panelId}
                        >
                          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-tertiary text-sm font-bold text-text-secondary">
                            {index + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{lesson.title}</span>
                            <span className="mt-0.5 block truncate text-xs text-text-muted">
                              {lesson.definition}
                            </span>
                          </span>
                          <ChevronDown
                            className={clsx(
                              'h-5 w-5 flex-shrink-0 text-text-muted transition-transform',
                              expanded && 'rotate-180',
                            )}
                          />
                        </button>

                        {expanded && (
                          <div id={panelId} className="mt-3 space-y-4 px-2 pb-2">
                            <div className="grid gap-3 md:grid-cols-2">
                              <div className="rounded-lg border border-primary/15 bg-primary/5 p-3">
                                <p className="text-xs font-bold text-primary">التعريف</p>
                                <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                                  {lesson.definition}
                                </p>
                              </div>
                              <div className="rounded-lg border border-warning/20 bg-warning/5 p-3">
                                <p className="text-xs font-bold text-warning">الإشكال</p>
                                <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                                  {lesson.problem}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-3">
                              {lesson.ideas.map((idea, ideaIndex) => (
                                <article
                                  key={`${lesson.id}-${ideaIndex}`}
                                  className="rounded-xl border border-border bg-card p-4"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <h4 className="text-sm font-bold leading-relaxed">
                                      {idea.thesis}
                                    </h4>
                                    <span className="badge badge-info">{idea.philosopher}</span>
                                  </div>
                                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                                    {idea.explanation}
                                  </p>
                                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                    <div className="rounded-lg border border-success/20 bg-success/5 p-3">
                                      <p className="flex items-center gap-1.5 text-xs font-bold text-success">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        ما يدعم الفكرة
                                      </p>
                                      <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                                        {idea.pro}
                                      </p>
                                    </div>
                                    <div className="rounded-lg border border-error/20 bg-error/5 p-3">
                                      <p className="flex items-center gap-1.5 text-xs font-bold text-error">
                                        <XCircle className="h-3.5 w-3.5" />
                                        ما يعارضها
                                      </p>
                                      <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                                        {idea.con}
                                      </p>
                                    </div>
                                  </div>
                                </article>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-text-muted">
        المحتوى موزع حسب المستويات الرسمية للمقرر المغربي · راجع كتابك المدرسي قبل الاقتباس الحرفي.
      </p>
    </div>
  );
}
