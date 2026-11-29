import { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import Navbar from './components/Navbar';
import Button from './components/Button';
import Modal from './components/Modal';
import ScrollToTop from './components/ScrollToTop';
import ErrorBoundary from './components/ErrorBoundary';
import { apiSlice, useGetMeQuery, useGetSettingsQuery } from './store/apiSlice';
import { useCuteDialog } from './context/useCuteDialog';
import { setInitialized, logout } from './store/authSlice';
import { checkHasSeenGuide, markGuideAsSeenLocal } from './utils/authUtils';
import type { RootState } from './store';
import './components/Skeleton.css';
import './App.css';

const Login = lazy(() => import('./views/auth/Login'));
const Register = lazy(() => import('./views/auth/Register'));
const ForgotPassword = lazy(() => import('./views/auth/ForgotPassword'));
const VerifyEmail = lazy(() => import('./views/auth/VerifyEmail'));
const WelcomePage = lazy(() => import('./views/guide/WelcomePage'));
const DashboardPage = lazy(() => import('./views/dashboard/DashboardPage'));
const Library = lazy(() => import('./views/Library'));
const StudyMode = lazy(() => import('./views/StudyMode'));
const DecksPage = lazy(() => import('./views/decks/DecksPage'));
const ProfilePage = lazy(() => import('./views/profile/ProfilePage'));
const SettingsPage = lazy(() => import('./views/settings/SettingsPage'));
const LanguageSettingsPage = lazy(() => import('./views/settings/LanguageSettingsPage'));
const MatchGame = lazy(() => import('./views/games/MatchGame'));
const StatsPage = lazy(() => import('./views/stats/StatsPage'));

const PageLoader = ({ label }: { label: string }) => (
  <div className="app-container loading-container">
    <div className="cute-loader">
      <span>🐰</span>
      <span>🥕</span>
      <span>✨</span>
    </div>
    <h2 className="loading-text">{label}</h2>
  </div>
);

function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [maintenanceNotice, setMaintenanceNotice] = useState<string | null>(null);

  const { user, isAuthenticated, isInitialized } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const { showAlert, closeDialog } = useCuteDialog();
  const { t, i18n } = useTranslation();

  // Always sync user profile when authenticated (apiSlice.getMe.onQueryStarted dispatches updateUser)
  const { data: meData, error: meError, isLoading: meLoading } = useGetMeQuery(undefined, {
    skip: !isAuthenticated,
  });

  const { data: settingsData } = useGetSettingsQuery(undefined, {
    skip: !isAuthenticated,
  });

  useEffect(() => {
    if (meData) {
      dispatch(setInitialized());
    } else if (meError) {
      dispatch(logout());
      dispatch(apiSlice.util.resetApiState());
      dispatch(setInitialized());
    }
  }, [meData, meError, dispatch]);

  // Sync dark theme preference to document root
  useEffect(() => {
    const rawSettings = (user?.settings || {}) as Record<string, unknown> & {
      preferences?: { darkTheme?: boolean };
    };
    const isDark =
      settingsData?.preferences?.darkTheme ??
      rawSettings.preferences?.darkTheme ??
      (typeof rawSettings.darkTheme === 'boolean' ? rawSettings.darkTheme : false);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, [settingsData?.preferences?.darkTheme, user?.settings]);

  // Sync user's saved language across devices when settings load
  useEffect(() => {
    const remoteLang = settingsData?.language;
    if (remoteLang && (remoteLang === 'en' || remoteLang === 'vi') && i18n.language !== remoteLang) {
      void i18n.changeLanguage(remoteLang);
    }
  }, [settingsData?.language, i18n]);

  // Global error handler for system-wide failures
  useEffect(() => {
    const handleSystemError = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      showAlert(t('common.error'), detail || t('common.system_error'), 'error');
    };
    window.addEventListener('system-error', handleSystemError);
    return () => window.removeEventListener('system-error', handleSystemError);
  }, [showAlert, t]);

  // Handle scheduled maintenance notifications gracefully
  useEffect(() => {
    const handleMaintenance = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setMaintenanceNotice(detail || t('common.maintenance_notice', 'The system is under scheduled maintenance.'));
    };
    window.addEventListener('system-maintenance', handleMaintenance);
    return () => window.removeEventListener('system-maintenance', handleMaintenance);
  }, [t]);

  // Redirect new users to full-screen guide
  useEffect(() => {
    if (isAuthenticated && isInitialized && user) {
      const hasSeen = checkHasSeenGuide(user);

      if (!hasSeen && location.pathname !== '/welcome') {
        if (location.pathname === '/dashboard' || location.pathname === '/') {
          closeDialog();
          navigate('/welcome', { replace: true });
        } else {
          markGuideAsSeenLocal(user);
        }
      }
    }
  }, [isAuthenticated, isInitialized, user, navigate, location.pathname, closeDialog]);

  // Redirect unauthenticated users back to login
  useEffect(() => {
    if (!isAuthenticated && isInitialized) {
      if (
        location.pathname !== '/login' &&
        location.pathname !== '/register' &&
        location.pathname !== '/forgot' &&
        location.pathname !== '/verify-email'
      ) {
        navigate('/login');
      }
    }
  }, [isAuthenticated, isInitialized, navigate, location.pathname]);

  // Show generic loading if checking session on hard reload
  if (isAuthenticated && !isInitialized && meLoading) {
    return <PageLoader label={t('common.loading')} />;
  }

  if (!isAuthenticated) {
    return (
      <ErrorBoundary>
        <div className="app-container">
          <Navbar />
          <main className="main-content auth-layout">
            <Suspense fallback={<PageLoader label={t('common.loading')} />}>
              <Routes>
                <Route path="/login" element={<Login onSwitch={() => navigate('/register')} onForgot={() => navigate('/forgot')} />} />
                <Route path="/register" element={<Register onSwitch={() => navigate('/login')} />} />
                <Route path="/forgot" element={<ForgotPassword onBack={() => navigate('/login')} />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
            </Suspense>
          </main>
        </div>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="app-container">
        <div className="decoration floating-1">🐰</div>
        <div className="decoration floating-2">🥕</div>
        <div className="decoration floating-3">✨</div>

        {location.pathname !== '/welcome' && <Navbar />}

        <main className="main-content">
          <Suspense fallback={<PageLoader label={t('common.loading')} />}>
            <Routes>
              <Route path="/welcome" element={<WelcomePage />} />
              <Route path="/profile" element={<ProfilePage onBack={() => navigate('/dashboard')} />} />
              <Route path="/settings" element={<SettingsPage onBack={() => navigate('/dashboard')} />} />
              <Route path="/settings/language" element={<LanguageSettingsPage onBack={() => navigate('/settings')} />} />
              <Route path="/match-game" element={<MatchGame onBack={() => navigate('/dashboard')} />} />
              <Route path="/study" element={<StudyMode onComplete={() => navigate('/dashboard')} />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/library" element={<Library />} />
              <Route path="/decks" element={<DecksPage />} />

              <Route path="/stats" element={<StatsPage onBack={() => navigate('/dashboard')} />} />
              <Route path="/stats/activity" element={<StatsPage onBack={() => navigate('/stats')} detail="activity" />} />
              <Route path="/stats/performance" element={<StatsPage onBack={() => navigate('/stats')} detail="performance" />} />
              <Route path="/stats/mastery" element={<StatsPage onBack={() => navigate('/stats')} detail="mastery" />} />
              <Route path="/stats/focus" element={<StatsPage onBack={() => navigate('/stats')} detail="focus" />} />
              <Route path="/stats/types" element={<StatsPage onBack={() => navigate('/stats')} detail="types" />} />

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </main>

        <Modal
          isOpen={Boolean(maintenanceNotice)}
          onClose={() => setMaintenanceNotice(null)}
          title={t('common.maintenance_title', '🚧 System Maintenance')}
        >
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <p style={{ fontSize: '1rem', lineHeight: '1.6', marginBottom: '1.5rem', color: 'var(--text-muted, #64748b)' }}>
              {maintenanceNotice}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <Button variant="outline" onClick={() => setMaintenanceNotice(null)}>
                {t('common.close', 'Close')}
              </Button>
              <Button variant="primary" onClick={() => window.location.reload()}>
                {t('common.retry', 'Retry')} 🔄
              </Button>
            </div>
          </div>
        </Modal>

        <ScrollToTop />
      </div>
    </ErrorBoundary>
  );
}

export default App;
