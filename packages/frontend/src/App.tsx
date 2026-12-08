import { Suspense, lazy, useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useTheme } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { LoadingSpinner } from './components/ui/LoadingSpinner';
import { LogoMark, LogoWordmark } from './components/brand/Logo';
import { Ban, Wrench } from 'lucide-react';
import { useVisitTracker } from './hooks/useVisitTracker';
import { SITE_CLOSED } from './site-closed';

// Lazy load pages for code splitting
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const NewCorrectionPage = lazy(() => import('./pages/NewCorrectionPage').then(m => ({ default: m.NewCorrectionPage })));
const MyCorrectionsPage = lazy(() => import('./pages/MyCorrectionsPage').then(m => ({ default: m.MyCorrectionsPage })));
const CorrectionDetailPage = lazy(() => import('./pages/CorrectionDetailPage').then(m => ({ default: m.CorrectionDetailPage })));
const MethodologyPage = lazy(() => import('./pages/MethodologyPage').then(m => ({ default: m.MethodologyPage })));
const ProgressPage = lazy(() => import('./pages/ProgressPage').then(m => ({ default: m.ProgressPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const KnowledgeBasePage = lazy(() => import('./pages/KnowledgeBasePage').then(m => ({ default: m.KnowledgeBasePage })));
const CurriculumPage = lazy(() => import('./pages/CurriculumPage').then(m => ({ default: m.CurriculumPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then(m => ({ default: m.AdminPage })));

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

function BannedScreen({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md text-center">
        <div className="flex flex-col items-center gap-3">
          <span className="brand-ring">
            <LogoMark size={64} />
          </span>
          <LogoWordmark size="lg" />
        </div>
        <div className="mt-7 rounded-2xl border border-error/30 bg-card p-6 shadow-lg">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-error/10 text-error">
            <Ban className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-extrabold text-text-primary">تم الحظر</h1>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">{message}</p>
          <p className="mt-4 text-[11px] text-text-muted">
            إن كنت تعتقد أن هذا خطأ، تواصل مع إدارة الموقع خارج المنصة.
          </p>
        </div>
        <p className="mt-6 text-[11px] font-medium text-text-muted">
          Developed by Bilal —{' '}
          <span className="font-bold tracking-[0.12em] text-text-secondary">BILAL BOUDABIA</span>
        </p>
      </div>
    </div>
  );
}

function ClosedScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md text-center">
        <div className="flex flex-col items-center gap-3">
          <span className="brand-ring">
            <LogoMark size={64} />
          </span>
          <LogoWordmark size="lg" />
        </div>
        <div className="mt-7 rounded-2xl border border-border bg-card p-6 shadow-lg">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Wrench className="h-6 w-6" />
          </span>
          <h1 className="text-xl font-extrabold text-text-primary">الموقع متوقف مؤقتاً</h1>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            نعتذر عن الإزعاج، الموقع مغلق حالياً لأعمال صيانة. سنعود في أقرب وقت إن شاء الله.
          </p>
        </div>
        <p className="mt-6 text-[11px] font-medium text-text-muted">
          Developed by Bilal —{' '}
          <span className="font-bold tracking-[0.12em] text-text-secondary">BILAL BOUDABIA</span>
        </p>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { theme } = useTheme();
  const location = useLocation();
  const [guestName] = useState(() => localStorage.getItem('philo-guest-name')?.trim() ?? '');
  const [bannedMessage, setBannedMessage] = useState('');
  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  useVisitTracker();

  // Full ban: the API answers 403 {banned:true} and the tracker/axios fire this event.
  useEffect(() => {
    const onBanned = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setBannedMessage(
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'تم حظر دخولك إلى هذا الموقع نهائياً من طرف الإدارة.',
      );
    };
    window.addEventListener('site:banned', onBanned);
    return () => window.removeEventListener('site:banned', onBanned);
  }, []);

  return (
    <div className={`page ${theme}`} data-theme={theme}>
      <AmbientBackground />
      <Suspense
        fallback={
          <div className="flex-center min-h-screen">
            <LoadingSpinner size="lg" />
          </div>
        }
      >
        {isAdminRoute ? (
          <Routes>
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        ) : SITE_CLOSED ? (
          <ClosedScreen />
        ) : bannedMessage ? (
          <BannedScreen message={bannedMessage} />
        ) : !guestName ? (
          <LoginPage />
        ) : (
          <Routes>
            {/* Guest-accessible routes */}
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/new-correction" element={<NewCorrectionPage />} />
              <Route path="/my-corrections" element={<MyCorrectionsPage />} />
              <Route path="/correction/:id" element={<CorrectionDetailPage />} />
              <Route path="/methodology" element={<MethodologyPage />} />
              <Route path="/knowledge-base" element={<KnowledgeBasePage />} />
              <Route path="/curriculum" element={<CurriculumPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            {/* Redirect root to dashboard or login */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        )}
      </Suspense>
    </div>
  );
}

function App() {
  return (
    <ToastProvider>
      <ScrollToTop />
      <AppRoutes />
    </ToastProvider>
  );
}

export default App;