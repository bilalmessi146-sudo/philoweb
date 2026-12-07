import React from 'react';
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import {
  LayoutDashboard,
  PlusCircle,
  FileText,
  BookOpen,
  TrendingUp,
  Settings,
  Brain,
  LogOut,
  User,
  Menu,
  X,
  Sun,
  Moon,
  ChevronDown,
  GraduationCap,
  Sparkles,
  BookMarked,
  Megaphone,
  Wrench,
  MessageSquare,
  Send,
} from 'lucide-react';
import { clsx } from 'clsx';
import { levelShort, storedLevel, storedStream, streamLabel } from '../constants/curriculum';
import { useSiteStatus } from '../hooks/useSiteStatus';
import { getVisitorId } from '../hooks/useVisitTracker';
import { LogoMark, LogoWordmark } from './brand/Logo';

type NavItem = { path: string; label: string; icon: React.ElementType };

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'مساحة العمل',
    items: [
      { path: '/dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
      { path: '/new-correction', label: 'تصحيح جديد', icon: PlusCircle },
      { path: '/my-corrections', label: 'تصحيحاتي', icon: FileText },
      { path: '/progress', label: 'التقدم والإحصائيات', icon: TrendingUp },
    ],
  },
  {
    title: 'التعلّم',
    items: [
      { path: '/methodology', label: 'المنهجية', icon: BookOpen },
      { path: '/curriculum', label: 'الدروس والمجزوءات', icon: BookMarked },
      { path: '/knowledge-base', label: 'قاعدة المعرفة', icon: Brain },
    ],
  },
  {
    title: 'الحساب',
    items: [{ path: '/settings', label: 'الإعدادات', icon: Settings }],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((group) => group.items);

export function Layout({ showHeader = true }: { showHeader?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { success } = useToast();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [announcementHidden, setAnnouncementHidden] = React.useState(
    () => sessionStorage.getItem('philo-announcement-hidden') === '1',
  );
  const [feedbackOpen, setFeedbackOpen] = React.useState(false);
  const [feedbackBody, setFeedbackBody] = React.useState('');
  const [feedbackState, setFeedbackState] = React.useState<'idle' | 'sending' | 'sent'>('idle');
  const [feedbackError, setFeedbackError] = React.useState('');
  const siteStatus = useSiteStatus();
  const storedName = localStorage.getItem('philo-guest-name')?.trim();
  const guestName = storedName || 'بلال';
  const currentLevel = storedLevel();
  const currentStream = storedStream(currentLevel);

  const isActive = (path: string) =>
    location.pathname === path ||
    (path !== '/dashboard' && location.pathname.startsWith(path));

  const currentPage = location.pathname.startsWith('/correction/')
    ? 'تقرير التصحيح'
    : ALL_NAV.find((item) => isActive(item.path))?.label || 'لوحة التحكم';
  const currentGroup = location.pathname.startsWith('/correction/')
    ? 'تصحيحاتي'
    : NAV_GROUPS.find((group) => group.items.some((item) => isActive(item.path)))?.title || 'مساحة العمل';

  const handleLogout = async () => {
    localStorage.removeItem('philo-guest-name');
    success('تم الخروج', 'أهلاً بك في Bilal Philo');
    setUserMenuOpen(false);
    window.location.assign('/login');
  };

  const sendFeedback = async () => {
    const body = feedbackBody.trim();
    if (body.length < 3) {
      setFeedbackError('اكتب رسالتك من 3 أحرف على الأقل.');
      return;
    }
    setFeedbackError('');
    setFeedbackState('sending');
    try {
      const visitorId = getVisitorId();
      const response = await fetch('/api/site/messages', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Visitor-Id': visitorId },
        body: JSON.stringify({ visitorId, name: guestName, level: currentLevel, body }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'تعذّر إرسال الرسالة.');
      }
      setFeedbackBody('');
      setFeedbackState('sent');
    } catch (error) {
      setFeedbackState('idle');
      setFeedbackError(error instanceof Error ? error.message : 'تعذّر إرسال الرسالة.');
    }
  };

  React.useEffect(() => {
    setSidebarOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname]);

  if (!showHeader) {
    return <Outlet />;
  }

  return (
    <div className="min-h-screen flex" dir="rtl">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw]',
          'bg-card border-l border-border shadow-xl lg:shadow-none',
          'transform transition-transform duration-300 ease-out lg:translate-x-0',
          'flex flex-col lg:sticky lg:top-0 lg:h-screen lg:z-30',
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        )}
        aria-label="القائمة الجانبية"
      >
        {/* Brand */}
        <div className="relative flex items-center justify-between h-[76px] px-5 border-b border-border">
          <Link to="/dashboard" className="flex items-center gap-3 group">
            <LogoMark size={48} className="flex-shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <LogoWordmark size="md" />
          </Link>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-5 bottom-0 h-px"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(199,154,62,0.55), transparent)' }}
          />
          <button
            className="lg:hidden p-2 rounded-lg hover:bg-tertiary text-text-secondary"
            onClick={() => setSidebarOpen(false)}
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-6" aria-label="التنقل الرئيسي">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-text-muted/80">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path);
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={clsx(
                        'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200',
                        active
                          ? 'bg-primary/10 text-primary border border-primary/20 shadow-sm'
                          : 'text-text-secondary border border-transparent hover:text-text-primary hover:bg-bg-primary/70'
                      )}
                      aria-current={active ? 'page' : undefined}
                    >
                      <Icon className="w-[19px] h-[19px] flex-shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                      {active && (
                        <span className="absolute right-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-full bg-primary" aria-hidden="true" />
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}

        </nav>

        {/* User */}
        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-3 rounded-xl px-2.5 py-2">
            <LogoMark size={36} variant="avatar" className="flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm truncate text-text-primary">{guestName}</p>
              <p className="text-[11px] text-text-muted truncate">
                {levelShort(currentLevel)} · {streamLabel(currentStream)}
              </p>
            </div>
            <Link
              to="/settings"
              className="p-1.5 rounded-lg text-text-muted hover:text-primary hover:bg-primary/10"
              aria-label="الإعدادات"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-bg-primary/80 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3 h-16 px-4 lg:px-6">
            <div className="flex items-center gap-2 min-w-0">
              <button
                className="lg:hidden p-2 rounded-lg hover:bg-tertiary text-text-secondary"
                onClick={() => setSidebarOpen(true)}
                aria-label="فتح القائمة"
              >
                <Menu className="w-6 h-6" />
              </button>
              <div className="min-w-0">
                <p className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                  <span>{currentGroup}</span>
                </p>
                <h1 className="text-base sm:text-lg font-bold text-text-primary truncate">{currentPage}</h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="hidden md:inline-flex chip chip-active">
                <GraduationCap className="w-3.5 h-3.5" />
                {levelShort(currentLevel)}
              </span>

              <button
                onClick={toggleTheme}
                className="p-2 rounded-xl border border-transparent hover:bg-tertiary hover:border-border text-text-secondary transition-colors"
                aria-label={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
                title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>

              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-xl border border-transparent hover:bg-tertiary hover:border-border transition-colors"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                >
                  <LogoMark size={32} variant="avatar" className="flex-shrink-0" />
                  <div className="hidden sm:block text-right leading-tight">
                    <p className="text-xs font-bold text-text-primary max-w-28 truncate">{guestName}</p>
                    <p className="text-[10px] text-text-muted">{levelShort(currentLevel)}</p>
                  </div>
                  <ChevronDown className="w-4 h-4 text-text-muted" />
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} aria-hidden="true" />
                    <div className="absolute left-0 top-full mt-2 w-52 bg-card border border-border rounded-xl shadow-xl py-1.5 z-50 animate-scaleIn">
                      <div className="px-4 py-2 border-b border-border mb-1">
                        <p className="text-sm font-bold text-text-primary truncate">{guestName}</p>
                        <p className="text-[11px] text-text-muted truncate">
                          {levelShort(currentLevel)} · {streamLabel(currentStream)}
                        </p>
                      </div>
                      <NavLink
                        to="/settings"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-text-secondary hover:text-text-primary hover:bg-tertiary"
                      >
                        <User className="w-4 h-4" />
                        <span>الملف الشخصي والإعدادات</span>
                      </NavLink>
                      <NavLink
                        to="/new-correction"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-text-secondary hover:text-text-primary hover:bg-tertiary"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>تصحيح مقال جديد</span>
                      </NavLink>
                      <hr className="my-1 border-border" />
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 w-full px-4 py-2 text-sm text-error hover:bg-error/10 text-right"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>تغيير الاسم</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {siteStatus.maintenance.enabled && (
          <div className="no-print flex items-start gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold leading-relaxed text-amber-700 dark:text-amber-400">
            <Wrench className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <span>{siteStatus.maintenance.text || 'التصحيح متوقف مؤقتاً، نعود قريباً إن شاء الله.'}</span>
          </div>
        )}

        {siteStatus.announcement.enabled && siteStatus.announcement.text && !announcementHidden && (
          <div className="no-print flex items-start gap-2 border-b border-primary/20 bg-primary/10 px-4 py-2.5 text-xs font-semibold leading-relaxed text-primary">
            <Megaphone className="mt-0.5 h-4 w-4 flex-shrink-0" />
            <p className="flex-1">{siteStatus.announcement.text}</p>
            <button
              type="button"
              onClick={() => {
                setAnnouncementHidden(true);
                sessionStorage.setItem('philo-announcement-hidden', '1');
              }}
              className="rounded-md px-1.5 text-primary/70 hover:text-primary"
              aria-label="إغلاق الإعلان"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <main className="flex-1">
          <Outlet />
        </main>

        <footer className="no-print border-t border-border/70 px-6 py-4 text-center text-xs text-text-muted">
          <p>Bilal Philo · تصحيح فلسفي وفق المنهجية المغربية</p>
          <p className="mt-1.5 font-medium">
            Developed by Bilal —{' '}
            <span className="font-bold tracking-[0.12em] text-text-secondary">BILAL BOUDABIA</span>
          </p>
        </footer>
      </div>

      {/* Floating owner-feedback button (visible on every student page) */}
      <button
        type="button"
        onClick={() => {
          setFeedbackOpen(true);
          setFeedbackError('');
          if (feedbackState === 'sent') setFeedbackState('idle');
        }}
        className="no-print fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-white shadow-lg transition-transform hover:scale-105"
      >
        <MessageSquare className="h-4 w-4" />
        بلّغ المالك / اقترح
      </button>

      {feedbackOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="إبلاغ مالك الموقع">
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-text-primary">بلّغ مالك الموقع</h2>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">
                  عندك مشكلة تقنية، أو اقتراح إضافة، أو خطأ لاحظته؟ اكتبه هنا وسيصل مباشرة إلى مالك الموقع.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFeedbackOpen(false)}
                className="rounded-lg p-1.5 text-text-muted hover:bg-tertiary"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {['واجهت مشكلة تقنية', 'أقترح إضافة', 'خطأ في التصحيح', 'سؤال عن الدروس'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setFeedbackBody(`${chip}: `);
                    setFeedbackState('idle');
                    setFeedbackError('');
                  }}
                  className="rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:border-primary hover:text-primary"
                >
                  {chip}
                </button>
              ))}
            </div>

            <textarea
              value={feedbackBody}
              onChange={(event) => {
                setFeedbackBody(event.target.value);
                setFeedbackState('idle');
                setFeedbackError('');
              }}
              rows={4}
              maxLength={1000}
              autoFocus
              placeholder="اكتب رسالتك هنا…"
              className="mt-3 w-full resize-none rounded-xl border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary outline-none focus:border-primary"
            />

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void sendFeedback()}
                disabled={feedbackState === 'sending' || feedbackBody.trim().length < 3}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {feedbackState === 'sending' ? 'جارٍ الإرسال…' : 'إرسال للمالك'}
              </button>
              {feedbackState === 'sent' && <span className="text-xs font-bold text-primary">وصلت رسالتك ✓ شكراً لك.</span>}
              {feedbackError && <span className="text-xs font-semibold text-error">{feedbackError}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
