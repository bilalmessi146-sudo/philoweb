import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent } from '../components/ui/Card';
import { api } from '../utils/api';
import { levelShort, streamLabel } from '../constants/curriculum';
import type { Assignment } from '../types';
import { CheckCircle2, Clock, FileText, Loader2, Plus, XCircle } from 'lucide-react';
import { clsx } from 'clsx';

type Filter = 'all' | 'completed' | 'processing' | 'failed';

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'completed', label: 'مكتملة' },
  { value: 'processing', label: 'قيد المعالجة' },
  { value: 'failed', label: 'فاشلة' },
];

function safeDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ar-MA', { day: '2-digit', month: 'short', year: 'numeric' });
}

function statusInfo(status: string) {
  switch (status) {
    case 'completed':
      return { label: 'مكتمل', className: 'badge-success', icon: <CheckCircle2 className="w-4 h-4" /> };
    case 'failed':
      return { label: 'تعذر التصحيح', className: 'badge-error', icon: <XCircle className="w-4 h-4" /> };
    case 'processing':
      return { label: 'قيد المعالجة', className: 'badge-info', icon: <Loader2 className="w-4 h-4 animate-spin" /> };
    default:
      return { label: 'في الانتظار', className: 'badge-warning', icon: <Clock className="w-4 h-4" /> };
  }
}

export function MyCorrectionsPage() {
  const [items, setItems] = useState<Assignment[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    api.getAssignments(1, 50)
      .then((response) => setItems(response.assignments))
      .catch(() => setLoadError('تعذر تحميل التصحيحات. تحقق من اتصال الخادم ثم أعد المحاولة.'))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'processing') return items.filter((item) => item.status === 'pending' || item.status === 'processing');
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

  return (
    <div className="main-content" dir="rtl">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">تصحيحاتي</h1>
          <p className="text-text-muted mt-2">جميع المقالات التي أرسلتها للتصحيح، مع النتائج والملاحظات.</p>
        </div>
        <Link to="/new-correction" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-primary-foreground transition-opacity hover:opacity-90">
          <Plus className="w-5 h-5" /> تصحيح جديد
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const count = item.value === 'all'
            ? items.length
            : item.value === 'processing'
              ? items.filter((assignment) => assignment.status === 'pending' || assignment.status === 'processing').length
              : items.filter((assignment) => assignment.status === item.value).length;
          return (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={clsx(
                'rounded-full border px-4 py-1.5 text-sm transition-colors',
                filter === item.value
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-text-secondary hover:border-primary/40'
              )}
            >
              {item.label} <span className="text-xs text-text-muted">({count})</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <Card><CardContent className="py-16 text-center"><Loader2 className="w-8 h-8 mx-auto animate-spin text-primary" /><p className="mt-3 text-text-muted">جارٍ تحميل تصحيحاتك...</p></CardContent></Card>
      ) : loadError ? (
        <Card><CardContent className="py-12 text-center text-error">{loadError}</CardContent></Card>
      ) : visible.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <FileText className="w-14 h-14 mx-auto text-text-muted mb-4" />
            <h3 className="text-lg font-medium">{items.length === 0 ? 'لا توجد مقالات بعد' : 'لا توجد نتائج في هذا التصنيف'}</h3>
            <p className="text-text-muted mt-2">{items.length === 0 ? 'ابدأ بإرسال مقالك الفلسفي الأول.' : 'جرّب تصنيفاً آخر.'}</p>
            {items.length === 0 && (
              <Link to="/new-correction" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-primary-foreground">
                <Plus className="w-4 h-4" /> إرسال مقال
              </Link>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {visible.map((item) => {
            const info = statusInfo(item.status);
            return (
              <Link key={item.id} to={`/correction/${item.id}`}>
                <Card hoverable>
                  <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-base font-semibold text-text-primary">{item.title || 'مقال فلسفي'}</h3>
                        <span className={clsx('badge', info.className)}>{info.icon}<span className="ml-1">{info.label}</span></span>
                      </div>
                      <p className="mt-1 text-sm text-text-muted">
                        {levelShort(item.gradeLevel)} · {streamLabel(item.academicStream)} · {safeDate(item.createdAt)}
                      </p>
                      {item.status === 'failed' && (
                        <p className="mt-1 text-xs text-error">{item.processingError || 'اضغط لمعرفة السبب وإعادة المحاولة.'}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-4 sm:flex-col sm:items-end">
                      <span className="text-2xl font-bold text-primary">
                        {typeof item.overallGrade === 'number' ? `${item.overallGrade.toFixed(1)}/20` : '—'}
                      </span>
                      <span className="text-xs text-text-muted">عرض التقرير</span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
