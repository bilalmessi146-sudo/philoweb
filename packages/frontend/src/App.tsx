import { Suspense, lazy, useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { Layout } from './components/Layout';
import { AmbientBackground } from './components/layout/AmbientBackground';
import { LoadingSpinner } from './components/ui/LoadingSpinner';
import { useVisitTracker } from './hooks/useVisitTracker';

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

function AppRoutes() {
  const { theme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [guestName] = useState(() => localStorage.getItem('philo-guest-name')?.trim() ?? '');
  const isAdminRoute = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  useVisitTracker();

  // Discreet owner shortcut: Ctrl+Shift+A. No visible link anywhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        navigate('/admin');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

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