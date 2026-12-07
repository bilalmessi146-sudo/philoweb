import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Ban,
  BookPlus,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { clsx } from 'clsx';
import { LogoMark, LogoWordmark } from '../components/brand/Logo';
import { levelLabel } from '../constants/curriculum';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/admin${path}`, {
    credentials: 'same-origin',
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
    ...init,
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    if (response.status === 401 && path !== '/login') {
      window.dispatchEvent(new Event('owner:unauthorized'));
    }
    throw new ApiError(typeof data.error === 'string' ? data.error : 'حدث خطأ غير متوقع.', response.status);
  }
  return data as T;
}

const dateFormatter = new Intl.DateTimeFormat('ar-MA-u-nu-latn', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Africa/Casablanca',
});

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const iso = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

function num(value: number | null | undefined): string {
  return Number(value ?? 0).toLocaleString('en-US');
}

// ---------------------------------------------------------------------------
// Login gate
// ---------------------------------------------------------------------------

function OwnerLogin({ onSuccess }: { onSuccess: () => void }) {
  const [passcode, setPasscode] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/login', { method: 'POST', body: JSON.stringify({ passcode: passcode.trim() }) });
      setPasscode('');
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الدخول.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center gap-3 mb-7">
          <span className="brand-ring">
            <LogoMark size={64} />
          </span>
          <LogoWordmark size="lg" />
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
            <ShieldCheck className="w-3.5 h-3.5" />
            لوحة المالك · دخول محمي
          </span>
        </div>

        <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-6 shadow-lg">
          <h1 className="text-xl font-extrabold text-text-primary">الدخول إلى لوحة التحكم</h1>
          <p className="mt-1.5 text-sm text-text-muted leading-relaxed">
            هذه الصفحة خاصة بمالك الموقع. أدخل رمز المالك السري للمتابعة.
          </p>

          <label className="mt-5 block text-xs font-bold text-text-secondary" htmlFor="owner-passcode">
            رمز المالك
          </label>
          <div className="mt-1.5 flex items-stretch gap-2">
            <input
              id="owner-passcode"
              type={show ? 'text' : 'password'}
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              dir="ltr"
              autoComplete="off"
              spellCheck={false}
              placeholder="PHILO-XXXX-XXXX-XXXX-XXXX"
              className="min-w-0 flex-1 rounded-xl border border-border bg-bg-primary px-3 py-2.5 text-sm font-mono tracking-wide text-text-primary outline-none focus:border-primary"
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShow((value) => !value)}
              className="rounded-xl border border-border px-3 text-text-muted hover:bg-tertiary"
              aria-label={show ? 'إخفاء الرمز' : 'إظهار الرمز'}
            >
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-xs font-semibold text-error">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || passcode.trim().length < 6}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-50"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
            دخول آمن
          </button>

          <p className="mt-4 text-[11px] leading-relaxed text-text-muted">
            بعد 5 محاولات خاطئة يُقفل الدخول 15 دقيقة. الجلسة تنتهي تلقائياً بعد 8 ساعات.
          </p>
        </form>

        <p className="mt-5 text-center text-[11px] text-text-muted">
          <Link to="/dashboard" className="font-semibold text-primary hover:underline">
            العودة إلى الموقع
          </Link>
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared UI bits
// ---------------------------------------------------------------------------

function Toggle({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={clsx(
        'flex h-6 w-11 flex-shrink-0 items-center rounded-full p-0.5 transition-colors',
        on ? 'justify-start bg-primary' : 'justify-end bg-border',
      )}
    >
      <span className="h-5 w-5 rounded-full bg-white shadow" />
    </button>
  );
}

function StatCard({ icon: Icon, label, value, hint }: { icon: React.ElementType; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-text-muted">
        <Icon className="w-4 h-4" />
        <span className="text-[11px] font-bold">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-extrabold text-text-primary">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-text-muted">{hint}</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

interface OverviewData {
  visits: {
    total: number;
    uniqueTotal: number;
    today: number;
    week: number;
    month: number;
    uniqueToday: number;
    uniqueWeek: number;
    uniqueMonth: number;
  };
  essays: { total: number; pending: number; failed: number; corrected: number; average: number };
  registered: number;
  unreadMessages: number;
  byLevel: Array<{ level: string; count: number }>;
  byStream: Array<{ stream: string; count: number }>;
  topPages: Array<{ path: string; count: number }>;
  referrers: Array<{ source: string; count: number }>;
  hours: Array<{ hour: number; count: number }>;
  series: Array<{ date: string; visits: number; visitors: number }>;
}

function Overview() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await api<OverviewData>('/overview'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تحميل الإحصائيات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) return <p className="text-sm text-text-muted">جارٍ تحميل الإحصائيات…</p>;
  if (error) return <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>;
  if (!data) return null;

  const maxVisits = Math.max(1, ...data.series.map((day) => day.visits));
  const maxHour = Math.max(1, ...data.hours.map((hour) => hour.count));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-text-primary">نظرة عامة</h2>
          <p className="text-xs text-text-muted">آخر تحديث: {formatDate(new Date().toISOString())}</p>
        </div>
        <button
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-text-secondary hover:bg-tertiary"
        >
          <RefreshCw className={clsx('w-3.5 h-3.5', loading && 'animate-spin')} />
          تحديث
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          icon={Users}
          label="زوار اليوم"
          value={num(data.visits.uniqueToday)}
          hint={`${num(data.visits.today)} زيارة`}
        />
        <StatCard
          icon={TrendingUp}
          label="زوار آخر 7 أيام"
          value={num(data.visits.uniqueWeek)}
          hint={`${num(data.visits.week)} زيارة`}
        />
        <StatCard
          icon={Activity}
          label="إجمالي الزوار"
          value={num(data.visits.uniqueTotal)}
          hint={`${num(data.visits.total)} زيارة`}
        />
        <StatCard
          icon={FileText}
          label="مقالات مصححة"
          value={num(data.essays.corrected)}
          hint={`متوسط النقطة: ${data.essays.average || 0}/20`}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-text-primary">الزيارات في آخر 14 يوماً</p>
            <span className="text-[11px] text-text-muted">الأعمدة = الزيارات</span>
          </div>
          <div className="mt-4 flex h-40 items-end gap-1.5" dir="ltr">
            {data.series.map((day) => (
              <div key={day.date} className="flex flex-1 flex-col items-center gap-1" title={`${day.date}: ${day.visits} زيارة / ${day.visitors} زائر`}>
                <div
                  className="w-full rounded-t bg-primary/80 transition-all hover:bg-primary"
                  style={{ height: `${Math.max(3, (day.visits / maxVisits) * 140)}px` }}
                />
                <span className="text-[9px] text-text-muted">{day.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-bold text-text-primary">حسب المستوى</p>
          <div className="mt-3 space-y-2">
            {data.byLevel.length === 0 && <p className="text-xs text-text-muted">لا توجد بيانات بعد.</p>}
            {data.byLevel.map((row) => (
              <div key={row.level} className="flex items-center justify-between gap-2">
                <span className="text-xs text-text-secondary">{levelLabel(row.level) || 'غير محدد'}</span>
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">{num(row.count)}</span>
              </div>
            ))}
          </div>

          <p className="mt-4 border-t border-border pt-3 text-sm font-bold text-text-primary">حسب الشعبة</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {data.byStream.slice(0, 6).map((row) => (
              <span key={row.stream} className="rounded-full border border-border px-2 py-0.5 text-[11px] text-text-secondary">
                {row.stream} · {num(row.count)}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-bold text-text-primary">أكثر الصفحات</p>
          <ul className="mt-3 space-y-1.5">
            {data.topPages.map((row) => (
              <li key={row.path} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-text-secondary" dir="ltr">
                  {row.path}
                </span>
                <span className="font-bold text-text-primary">{num(row.count)}</span>
              </li>
            ))}
            {data.topPages.length === 0 && <li className="text-xs text-text-muted">لا توجد بيانات بعد.</li>}
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-bold text-text-primary">مصادر الزيارات</p>
          <ul className="mt-3 space-y-1.5">
            {data.referrers.map((row) => (
              <li key={row.source} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-text-secondary">{row.source}</span>
                <span className="font-bold text-text-primary">{num(row.count)}</span>
              </li>
            ))}
            {data.referrers.length === 0 && <li className="text-xs text-text-muted">لا توجد بيانات بعد.</li>}
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm font-bold text-text-primary">أوقات النشاط</p>
          <div className="mt-4 flex h-24 items-end gap-0.5" dir="ltr">
            {Array.from({ length: 24 }, (_, hour) => {
              const value = data.hours.find((row) => row.hour === hour)?.count ?? 0;
              return (
                <div
                  key={hour}
                  className="flex-1 rounded-t bg-primary/70"
                  style={{ height: `${Math.max(2, (value / maxHour) * 92)}px` }}
                  title={`${hour}:00 — ${value}`}
                />
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-[9px] text-text-muted" dir="ltr">
            <span>00</span>
            <span>06</span>
            <span>12</span>
            <span>18</span>
            <span>23</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={FileText} label="كل المقالات" value={num(data.essays.total)} />
        <StatCard icon={Clock} label="قيد التصحيح" value={num(data.essays.pending)} />
        <StatCard icon={MessageSquare} label="رسائل جديدة" value={num(data.unreadMessages)} />
        <StatCard icon={Users} label="حسابات مسجلة" value={num(data.registered)} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Visitors
// ---------------------------------------------------------------------------

interface VisitorRow {
  visitorId: string;
  name: string;
  level: string;
  stream: string;
  visits: number;
  blocked: boolean;
  firstSeen: string;
  lastSeen: string;
  essays: number;
  average: number | null;
}

function Visitors() {
  const [rows, setRows] = useState<VisitorRow[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (search: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await api<{ total: number; items: VisitorRow[] }>(
        `/visitors?q=${encodeURIComponent(search)}&limit=60`,
      );
      setRows(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تحميل الزوار.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(query), query ? 350 : 0);
    return () => window.clearTimeout(timer);
  }, [query, load]);

  const toggleBlock = async (row: VisitorRow) => {
    const next = !row.blocked;
    if (
      next &&
      !window.confirm(
        `حظر «${row.name}» كلياً من الموقع؟\n\nلن يستطيع الدخول إلى الموقع إطلاقاً (لا تصحيح، لا رسائل، لا أي صفحة). يمكنك إلغاء الحظر لاحقاً من نفس الزر.`,
      )
    )
      return;
    try {
      await api(`/visitors/${encodeURIComponent(row.visitorId)}/block`, {
        method: 'POST',
        body: JSON.stringify({ blocked: next }),
      });
      setRows((current) => current.map((item) => (item.visitorId === row.visitorId ? { ...item, blocked: next } : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تحديث الحالة.');
    }
  };

  const deleteVisitor = async (row: VisitorRow) => {
    if (!window.confirm(`حذف سجل «${row.name}» وزياراته من اللوحة نهائياً؟`)) return;
    try {
      await api(`/visitors/${encodeURIComponent(row.visitorId)}`, { method: 'DELETE' });
      setRows((current) => current.filter((item) => item.visitorId !== row.visitorId));
      setTotal((current) => Math.max(0, current - 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حذف السجل.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-text-primary">الزوار والطلبة</h2>
          <p className="text-xs text-text-muted">
            {num(total)} زائر مسجّل في التتبّع · زر «حظر كامل» يمنع الدخول إلى الموقع نهائياً، وليس التصحيح فقط
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث بالاسم أو المستوى…"
            className="w-full rounded-xl border border-border bg-card py-2 pr-9 pl-3 text-sm text-text-primary outline-none focus:border-primary"
          />
        </div>
      </div>

      {error && <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-tertiary/60 text-right text-[11px] text-text-muted">
            <tr>
              <th className="px-4 py-2.5 font-bold">الاسم</th>
              <th className="px-4 py-2.5 font-bold">المستوى</th>
              <th className="px-4 py-2.5 font-bold">الشعبة</th>
              <th className="px-4 py-2.5 font-bold">زيارات</th>
              <th className="px-4 py-2.5 font-bold">مقالات</th>
              <th className="px-4 py-2.5 font-bold">المعدل</th>
              <th className="px-4 py-2.5 font-bold">آخر ظهور</th>
              <th className="px-4 py-2.5 font-bold">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.visitorId} className="border-t border-border/70">
                <td className="px-4 py-2.5 font-semibold text-text-primary">{row.name}</td>
                <td className="px-4 py-2.5 text-text-secondary">{levelLabel(row.level) || '—'}</td>
                <td className="px-4 py-2.5 text-text-secondary">{row.stream || '—'}</td>
                <td className="px-4 py-2.5 text-text-secondary">{num(row.visits)}</td>
                <td className="px-4 py-2.5 text-text-secondary">{num(row.essays)}</td>
                <td className="px-4 py-2.5 text-text-secondary">{row.average != null ? `${row.average}/20` : '—'}</td>
                <td className="px-4 py-2.5 text-[11px] text-text-muted">{formatDate(row.lastSeen)}</td>
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => void toggleBlock(row)}
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold',
                        row.blocked
                          ? 'border-error/30 bg-error/10 text-error'
                          : 'border-border text-text-secondary hover:bg-tertiary',
                      )}
                    >
                      <Ban className="w-3 h-3" />
                      {row.blocked ? 'محظور كلياً' : 'حظر كامل'}
                    </button>
                    <button
                      onClick={() => void deleteVisitor(row)}
                      className="rounded-lg border border-border p-1.5 text-text-muted hover:bg-error/10 hover:text-error"
                      aria-label={`حذف سجل ${row.name}`}
                      title="حذف السجل"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-text-muted">
                  لا يوجد زوار بعد. ستظهر الأسماء هنا بعد أن يبدأ الناس استعمال الموقع.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {loading && <p className="px-4 py-3 text-xs text-text-muted">جارٍ التحميل…</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Essays
// ---------------------------------------------------------------------------

interface EssayRow {
  id: string;
  title: string;
  question: string;
  level: string;
  stream: string;
  status: string;
  createdAt: string;
  grade: number | null;
  studentName: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'قيد التصحيح',
  processing: 'قيد التصحيح',
  completed: 'مصحح',
  failed: 'فشل',
};

function Essays() {
  const [rows, setRows] = useState<EssayRow[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await api<{ total: number; items: EssayRow[] }>('/corrections?limit=60');
        setRows(data.items);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذّر تحميل المقالات.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-text-primary">المقالات الواردة</h2>
        <p className="text-xs text-text-muted">{num(total)} مقال في الموقع (عرض آخر 60)</p>
      </div>
      {error && <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}

      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.id} className="rounded-xl border border-border bg-card p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-text-primary">{row.title || 'بدون عنوان'}</p>
                <p className="truncate text-[11px] text-text-muted">{row.question}</p>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="rounded-full bg-tertiary px-2 py-0.5 font-semibold text-text-secondary">
                  {levelLabel(row.level) || row.level || '—'}
                </span>
                <span className="text-text-muted">{row.studentName}</span>
                <span
                  className={clsx(
                    'rounded-full px-2 py-0.5 font-bold',
                    row.status === 'completed'
                      ? 'bg-primary/10 text-primary'
                      : row.status === 'failed'
                        ? 'bg-error/10 text-error'
                        : 'bg-amber-500/10 text-amber-600',
                  )}
                >
                  {STATUS_LABEL[row.status] || row.status}
                </span>
                {row.grade != null && <span className="font-extrabold text-text-primary">{row.grade}/20</span>}
              </div>
            </div>
            <p className="mt-1 text-[10px] text-text-muted">{formatDate(row.createdAt)}</p>
          </div>
        ))}
        {!loading && rows.length === 0 && <p className="text-sm text-text-muted">لا توجد مقالات بعد.</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

interface MessageRow {
  id: string;
  name: string;
  level: string;
  body: string;
  read: boolean;
  createdAt: string;
}

function Messages() {
  const [rows, setRows] = useState<MessageRow[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (current: 'all' | 'unread') => {
    setLoading(true);
    try {
      const data = await api<{ items: MessageRow[] }>(`/messages?filter=${current === 'unread' ? 'unread' : 'all'}`);
      setRows(data.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تحميل الرسائل.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const markRead = async (id: string) => {
    await api(`/messages/${id}/read`, { method: 'POST' }).catch(() => undefined);
    setRows((current) => current.map((row) => (row.id === id ? { ...row, read: true } : row)));
  };

  const remove = async (id: string) => {
    if (!window.confirm('حذف هذه الرسالة نهائياً؟')) return;
    await api(`/messages/${id}`, { method: 'DELETE' }).catch(() => undefined);
    setRows((current) => current.filter((row) => row.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-text-primary">صندوق الرسائل</h2>
          <p className="text-xs text-text-muted">ملاحظات واقتراحات الطلبة</p>
        </div>
        <div className="flex rounded-lg border border-border p-0.5 text-xs">
          {(['all', 'unread'] as const).map((value) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={clsx(
                'rounded-md px-3 py-1 font-bold',
                filter === value ? 'bg-primary text-white' : 'text-text-secondary',
              )}
            >
              {value === 'all' ? 'الكل' : 'غير مقروءة'}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}

      <div className="space-y-2">
        {rows.map((row) => (
          <div
            key={row.id}
            className={clsx(
              'rounded-xl border bg-card p-3',
              row.read ? 'border-border' : 'border-primary/40 bg-primary/5',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-text-primary">
                {row.name}
                {row.level && <span className="mr-2 text-[11px] font-normal text-text-muted">· {levelLabel(row.level)}</span>}
              </p>
              <span className="text-[10px] text-text-muted">{formatDate(row.createdAt)}</span>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">{row.body}</p>
            <div className="mt-2 flex gap-3 text-[11px]">
              {!row.read && (
                <button onClick={() => void markRead(row.id)} className="inline-flex items-center gap-1 font-bold text-primary">
                  <Check className="w-3.5 h-3.5" /> تمت القراءة
                </button>
              )}
              <button onClick={() => void remove(row.id)} className="inline-flex items-center gap-1 font-bold text-error">
                <Trash2 className="w-3.5 h-3.5" /> حذف
              </button>
            </div>
          </div>
        ))}
        {!loading && rows.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-text-muted">
            لا توجد رسائل {filter === 'unread' ? 'غير مقروءة' : 'بعد'}.
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Content + site config
// ---------------------------------------------------------------------------

interface OwnerCard {
  id: string;
  title: string;
  content: string;
  level: string;
  module: number;
  createdAt: string;
}

function Content() {
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementText, setAnnouncementText] = useState('');
  const [maintenanceEnabled, setMaintenanceEnabled] = useState(false);
  const [maintenanceText, setMaintenanceText] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMessage, setConfigMessage] = useState('');

  const [cards, setCards] = useState<OwnerCard[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [level, setLevel] = useState<'ALL' | 'TC' | '1BAC' | '2BAC'>('ALL');
  const [savingCard, setSavingCard] = useState(false);
  const [cardError, setCardError] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const config = await api<{
          announcementEnabled: boolean;
          announcementText: string;
          maintenanceEnabled: boolean;
          maintenanceText: string;
        }>('/config');
        setAnnouncementEnabled(config.announcementEnabled);
        setAnnouncementText(config.announcementText);
        setMaintenanceEnabled(config.maintenanceEnabled);
        setMaintenanceText(config.maintenanceText);
        const content = await api<{ items: OwnerCard[] }>('/content');
        setCards(content.items);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذّر تحميل الإعدادات.');
      }
    })();
  }, []);

  const saveConfig = async () => {
    setSavingConfig(true);
    setConfigMessage('');
    try {
      await api('/config', {
        method: 'PUT',
        body: JSON.stringify({ announcementEnabled, announcementText, maintenanceEnabled, maintenanceText }),
      });
      setConfigMessage('تم الحفظ ✓ التغيير ظاهر للطلبة فوراً.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الحفظ.');
    } finally {
      setSavingConfig(false);
    }
  };

  const addCard = async (event: React.FormEvent) => {
    event.preventDefault();
    setCardError('');
    setSavingCard(true);
    try {
      await api('/content', {
        method: 'POST',
        body: JSON.stringify({ title, content: body, level }),
      });
      const content = await api<{ items: OwnerCard[] }>('/content');
      setCards(content.items);
      setTitle('');
      setBody('');
    } catch (err) {
      setCardError(err instanceof Error ? err.message : 'تعذّر إضافة البطاقة.');
    } finally {
      setSavingCard(false);
    }
  };

  const deleteCard = async (id: string) => {
    if (!window.confirm('حذف هذه البطاقة من قاعدة المعرفة؟')) return;
    await api(`/content/${id}`, { method: 'DELETE' }).catch(() => undefined);
    setCards((current) => current.filter((card) => card.id !== id));
  };

  return (
    <div className="space-y-5">
      {error && <p className="rounded-xl border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{error}</p>}

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
              <Megaphone className="w-4 h-4" /> شريط إعلان
            </p>
            <Toggle on={announcementEnabled} onChange={setAnnouncementEnabled} label="تشغيل الإعلان" />
          </div>
          <textarea
            value={announcementText}
            onChange={(event) => setAnnouncementText(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="اكتب رسالة قصيرة تظهر أعلى الموقع…"
            className="mt-3 w-full resize-none rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          />
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
              <Wrench className="w-4 h-4" /> وضع الصيانة
            </p>
            <Toggle on={maintenanceEnabled} onChange={setMaintenanceEnabled} label="تشغيل الصيانة" />
          </div>
          <textarea
            value={maintenanceText}
            onChange={(event) => setMaintenanceText(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="رسالة تظهر للطلبة أثناء توقف التصحيح…"
            className="mt-3 w-full resize-none rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          />
          <p className="mt-1.5 text-[11px] text-text-muted">عند التشغيل يتوقف إنشاء تصحيحات جديدة فوراً.</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => void saveConfig()}
          disabled={savingConfig}
          className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          حفظ إعدادات الموقع
        </button>
        {configMessage && <span className="text-xs font-semibold text-primary">{configMessage}</span>}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
          <BookPlus className="w-4 h-4" /> بطاقات تعليمية تُضاف لقاعدة المعرفة
        </p>
        <form onSubmit={addCard} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="عنوان البطاقة (مثال: مفهوم الوعي عند سارتر)"
            maxLength={160}
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          />
          <select
            value={level}
            onChange={(event) => setLevel(event.target.value as typeof level)}
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          >
            <option value="ALL">كل المستويات</option>
            <option value="TC">الجذع المشترك</option>
            <option value="1BAC">الأولى باك</option>
            <option value="2BAC">الثانية باك</option>
          </select>
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            rows={4}
            maxLength={4000}
            placeholder="المحتوى التعليمي…"
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary sm:col-span-2"
          />
          <div className="flex items-center gap-3 sm:col-span-2">
            <button
              type="submit"
              disabled={savingCard || title.trim().length < 3 || body.trim().length < 10}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {savingCard ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookPlus className="w-4 h-4" />}
              إضافة البطاقة
            </button>
            {cardError && <span className="text-xs font-semibold text-error">{cardError}</span>}
          </div>
        </form>

        <div className="mt-4 space-y-2 border-t border-border pt-3">
          {cards.length === 0 && <p className="text-xs text-text-muted">لم تُضف بطاقات بعد.</p>}
          {cards.map((card) => (
            <div key={card.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-2.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-text-primary">{card.title}</p>
                <p className="line-clamp-2 text-[11px] text-text-muted">{card.content}</p>
                <p className="mt-0.5 text-[10px] text-text-muted">
                  {card.level === '[]' ? 'كل المستويات' : card.level.replace(/[[\]"]/g, ' ')} · {formatDate(card.createdAt)}
                </p>
              </div>
              <button onClick={() => void deleteCard(card.id)} className="rounded-lg p-1.5 text-error hover:bg-error/10" aria-label="حذف البطاقة">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Security
// ---------------------------------------------------------------------------

interface AuditRow {
  action: string;
  detail: string;
  created_at: string;
}

const ACTION_LABEL: Record<string, string> = {
  login: 'دخول إلى اللوحة',
  logout: 'خروج',
  'visitor.block': 'حظر زائر كلياً من الموقع',
  'visitor.unblock': 'إلغاء حظر زائر',
  'visitor.delete': 'حذف سجل زائر من اللوحة',
  'message.delete': 'حذف رسالة',
  'config.update': 'تعديل إعدادات الموقع',
  'content.create': 'إضافة بطاقة معرفة',
  'content.delete': 'حذف بطاقة معرفة',
  'passcode.change': 'تغيير رمز المالك',
};

function Security({ usingEnvKey, onLogout }: { usingEnvKey: boolean; onLogout: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [audit, setAudit] = useState<AuditRow[]>([]);

  useEffect(() => {
    api<{ items: AuditRow[] }>('/audit')
      .then((data) => setAudit(data.items))
      .catch(() => undefined);
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (next !== confirm) {
      setError('الرمز الجديد وتأكيده غير متطابقين.');
      return;
    }
    if (next.trim().length < 12) {
      setError('اجعل الرمز الجديد 12 حرفاً على الأقل.');
      return;
    }
    setBusy(true);
    try {
      await api('/passcode', { method: 'POST', body: JSON.stringify({ current, next }) });
      setCurrent('');
      setNext('');
      setConfirm('');
      setMessage('تم تغيير الرمز ✓ استعمله في الدخول القادم.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر تغيير الرمز.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-bold text-text-primary">
          <ShieldCheck className="w-4 h-4" /> حماية اللوحة
        </p>
        <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-text-muted">
          <li>• الجلسة تنتهي بعد 8 ساعات، والكوكي غير قابل للقراءة من JavaScript.</li>
          <li>• 5 محاولات خاطئة تقفل الدخول 15 دقيقة، وهناك حد عام للأمان.</li>
          <li>• لا يوجد أي رابط للوحة داخل واجهة الطلبة.</li>
        </ul>

        <form onSubmit={submit} className="mt-4 grid gap-2 sm:grid-cols-3">
          <input
            type="password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            placeholder="الرمز الحالي"
            dir="ltr"
            autoComplete="off"
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          />
          <input
            type="password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            placeholder="الرمز الجديد (12+ حرفاً)"
            dir="ltr"
            autoComplete="new-password"
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          />
          <input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder="تأكيد الرمز الجديد"
            dir="ltr"
            autoComplete="new-password"
            className="rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
          />
          <div className="flex items-center gap-3 sm:col-span-3">
            <button
              type="submit"
              disabled={busy || !current || next.length < 12}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              تغيير الرمز
            </button>
            {message && <span className="text-xs font-semibold text-primary">{message}</span>}
            {error && <span className="text-xs font-semibold text-error">{error}</span>}
          </div>
        </form>

        {usingEnvKey && (
          <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-700 dark:text-amber-400">
            لاحظتُ أن <code>ADMIN_KEY</code> مضبوط في Cloudflare، لذا فهو يتقدّم على أي رمز تغيّره هنا. لتغيير الرمز
            فعلياً، حدّث المتغيّر من لوحة Cloudflare أو احذفه ليعود العمل بالرمز المحفوظ داخل الموقع.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4">
        <p className="text-sm font-bold text-text-primary">سجل العمليات</p>
        <ul className="mt-2 divide-y divide-border/70 text-xs">
          {audit.map((row, index) => (
            <li key={`${row.created_at}-${index}`} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span className="font-semibold text-text-secondary">{ACTION_LABEL[row.action] || row.action}</span>
              <span className="max-w-[55%] truncate text-text-muted" dir="ltr">
                {row.detail}
              </span>
              <span className="text-[10px] text-text-muted">{formatDate(row.created_at)}</span>
            </li>
          ))}
          {audit.length === 0 && <li className="py-2 text-text-muted">لا توجد عمليات مسجلة بعد.</li>}
        </ul>
      </div>

      <button
        onClick={() => void onLogout()}
        className="inline-flex items-center gap-1.5 rounded-xl border border-error/30 bg-error/10 px-4 py-2 text-sm font-bold text-error"
      >
        <LogOut className="w-4 h-4" /> إنهاء الجلسة الآن
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

type Section = 'overview' | 'visitors' | 'essays' | 'messages' | 'content' | 'security';

const SECTIONS: Array<{ id: Section; label: string; icon: React.ElementType }> = [
  { id: 'overview', label: 'نظرة عامة', icon: TrendingUp },
  { id: 'visitors', label: 'الزوار', icon: Users },
  { id: 'essays', label: 'المقالات', icon: FileText },
  { id: 'messages', label: 'الرسائل', icon: MessageSquare },
  { id: 'content', label: 'المحتوى والإعلان', icon: Megaphone },
  { id: 'security', label: 'الأمان', icon: ShieldCheck },
];

export function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [usingEnvKey, setUsingEnvKey] = useState(false);
  const [section, setSection] = useState<Section>('overview');

  const checkSession = useCallback(async () => {
    try {
      const data = await api<{ authenticated: boolean; usingEnvKey: boolean }>('/session');
      setUsingEnvKey(Boolean(data.usingEnvKey));
      setAuthed(true);
    } catch {
      setAuthed(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'لوحة المالك | Bilal Philo';
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex, nofollow');
    return () => {
      robots?.setAttribute('content', 'index, follow');
    };
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    const onUnauthorized = () => setAuthed(false);
    window.addEventListener('owner:unauthorized', onUnauthorized);
    return () => window.removeEventListener('owner:unauthorized', onUnauthorized);
  }, []);

  const logout = async () => {
    await api('/logout', { method: 'POST' }).catch(() => undefined);
    setAuthed(false);
  };

  const active = useMemo(() => SECTIONS.find((item) => item.id === section) ?? SECTIONS[0], [section]);

  if (authed === null) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
      </div>
    );
  }

  if (!authed) return <OwnerLogin onSuccess={() => void checkSession()} />;

  return (
    <div className="min-h-screen bg-bg-primary" dir="rtl">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <LogoMark size={40} />
            <div className="hidden sm:block">
              <p className="text-sm font-extrabold leading-none text-text-primary">Bilal Philo</p>
              <p className="mt-1 text-[10px] font-bold text-primary">لوحة المالك</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/dashboard"
              className="rounded-lg border border-border px-3 py-1.5 text-[11px] font-bold text-text-secondary hover:bg-tertiary"
            >
              فتح الموقع
            </Link>
            <button
              onClick={() => void logout()}
              className="inline-flex items-center gap-1 rounded-lg bg-error/10 px-3 py-1.5 text-[11px] font-bold text-error"
            >
              <LogOut className="w-3.5 h-3.5" /> خروج
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-5">
        <nav className="mb-5 flex gap-1.5 overflow-x-auto pb-1">
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === section;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={clsx(
                  'inline-flex flex-shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-colors',
                  isActive
                    ? 'border-primary/30 bg-primary/10 text-primary'
                    : 'border-border bg-card text-text-secondary hover:bg-tertiary',
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="pb-10">
          {section === 'overview' && <Overview />}
          {section === 'visitors' && <Visitors />}
          {section === 'essays' && <Essays />}
          {section === 'messages' && <Messages />}
          {section === 'content' && <Content />}
          {section === 'security' && <Security usingEnvKey={usingEnvKey} onLogout={logout} />}
        </div>

        <p className="pb-8 text-center text-[10px] text-text-muted">
          {active.label} · جلسة محمية · Developed by Bilal — BILAL BOUDABIA
        </p>
      </div>
    </div>
  );
}
