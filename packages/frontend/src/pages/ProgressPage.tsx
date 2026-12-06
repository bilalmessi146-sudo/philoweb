import { useEffect, useMemo, useState } from 'react';
import { Award, FileText, Target, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { api } from '../utils/api';
import type { Assignment } from '../types';

const skillDefinitions = [
  { key: 'understandingScore', label: 'الفهم', max: 4 },
  { key: 'analysisScore', label: 'التحليل', max: 5 },
  { key: 'discussionScore', label: 'المناقشة', max: 5 },
  { key: 'synthesisScore', label: 'التركيب', max: 3 },
  { key: 'formalScore', label: 'الجوانب الشكلية', max: 3 },
] as const;

export function ProgressPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getAssignments(1, 100)
      .then((result) => setAssignments(result.assignments))
      .catch(() => setError('تعذر تحميل التقدم. تحقق من اتصال الخادم ثم أعد المحاولة.'))
      .finally(() => setLoading(false));
  }, []);

  const stats = useMemo(() => {
    const completed = assignments.filter((item) => item.status === 'completed' && typeof item.overallGrade === 'number');
    const grades = completed.map((item) => item.overallGrade as number);
    return {
      completed,
      average: grades.length ? grades.reduce((sum, grade) => sum + grade, 0) / grades.length : undefined,
      highest: grades.length ? Math.max(...grades) : undefined,
    };
  }, [assignments]);

  return (
    <div className="main-content" dir="rtl">
      <div className="mb-8"><h1 className="text-3xl font-bold">التقدم والإحصائيات</h1><p className="text-text-muted mt-2">نتائجك الفعلية تساعدك على متابعة تطور مهاراتك</p></div>
      {error && <p role="alert" className="mb-5 rounded-lg bg-error/10 p-4 text-error">{error}</p>}
      <div className="grid gap-5 md:grid-cols-3 mb-8">
        {[
          { label: 'المقالات المصححة', value: loading ? '…' : String(stats.completed.length), Icon: FileText },
          { label: 'المعدل', value: loading ? '…' : stats.average === undefined ? '—' : `${stats.average.toFixed(1)}/20`, Icon: TrendingUp },
          { label: 'أفضل تقدير', value: loading ? '…' : stats.highest === undefined ? '—' : `${stats.highest.toFixed(1)}/20`, Icon: Award },
        ].map(({ label, value, Icon }) => (
          <Card key={label}><CardContent className="flex items-center gap-4"><div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center"><Icon className="w-6 h-6 text-primary" /></div><div><p className="text-2xl font-bold">{value}</p><p className="text-sm text-text-muted">{label}</p></div></CardContent></Card>
        ))}
      </div>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Target className="w-5 h-5" /> المهارات الفلسفية</CardTitle></CardHeader><CardContent className="space-y-5">
        {stats.completed.length === 0 && !loading ? <p className="text-text-muted">ستظهر مؤشرات المهارات بعد إكمال أول تصحيح حقيقي.</p> : skillDefinitions.map(({ key, label, max }) => {
          const average = stats.completed.length
            ? stats.completed.reduce((sum, item) => sum + (item[key] || 0), 0) / stats.completed.length
            : 0;
          return <div key={key}><div className="flex justify-between mb-2"><span>{label}</span><span>{average.toFixed(1)}/{max}</span></div><div className="progress-bar"><div className="progress-fill progress-fill-good" style={{ width: `${Math.min(100, (average / max) * 100)}%` }} /></div></div>;
        })}
      </CardContent></Card>
    </div>
  );
}
