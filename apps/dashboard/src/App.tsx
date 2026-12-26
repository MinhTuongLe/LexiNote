import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState } from './store';
import { logout, updateUser } from './store/slices/authSlice';
import { useGetMeQuery } from './store/api/authApi';
import { dashboardApi } from './store/api/dashboardApi';
import AdminLayout from './layout/AdminLayout';
import ErrorBoundary from './components/common/ErrorBoundary';

const LoginPage = lazy(() => import('./pages/LoginPage'));
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const UserManagementPage = lazy(() => import('./pages/UserManagementPage'));
const WordLibraryPage = lazy(() => import('./pages/WordLibraryPage'));
const DeckManagementPage = lazy(() => import('./pages/DeckManagementPage/DeckManagementPage'));
const ModerationPage = lazy(() => import('./pages/ModerationPage/ModerationPage'));
const AuditLogPage = lazy(() => import('./pages/AuditLogPage/AuditLogPage'));
const TrashPage = lazy(() => import('./pages/TrashPage/TrashPage'));
const SystemConfigPage = lazy(() => import('./pages/SystemConfigPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="w-7 h-7 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
  </div>
);

const isAuthRejection = (error: unknown): boolean => {
  if (!error || typeof error !== 'object' || !('status' in error)) return false;
  const status = (error as { status?: unknown }).status;
  return status === 401 || status === 403;
};

export const ProtectedRoute: React.FC = () => {
  const dispatch = useDispatch();
  const { isAuthenticated, user, token } = useSelector((state: RootState) => state.auth);
  const { data: meData, isError, error, isLoading, refetch } = useGetMeQuery(undefined, {
    skip: !isAuthenticated || !token,
  });

  const authRejected = isError && isAuthRejection(error);

  useEffect(() => {
    if (meData) {
      if (meData.role !== 'ADMIN') {
        dispatch(logout());
        dispatch(dashboardApi.util.resetApiState());
      } else {
        dispatch(updateUser(meData));
      }
    }
  }, [meData, dispatch]);

  useEffect(() => {
    if (authRejected) {
      dispatch(logout());
      dispatch(dashboardApi.util.resetApiState());
    }
  }, [authRejected, dispatch]);

  if (!isAuthenticated || !token || authRejected) {
    return <Navigate to="/login" replace />;
  }

  const effectiveRole = meData?.role ?? user?.role;
  if (effectiveRole && effectiveRole !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  if (isLoading && effectiveRole !== 'ADMIN') {
    return <PageLoader />;
  }

  if (isError && effectiveRole !== 'ADMIN') {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background">
        <div className="max-w-md w-full rounded-xl border border-border bg-card p-6 text-center space-y-4 shadow-xs">
          <h2 className="text-base font-bold text-foreground">Unable to verify administrator session</h2>
          <p className="text-xs text-muted-foreground">
            The dashboard could not reach the API server. Your local session has been preserved.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary/90 cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (effectiveRole !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      {isError && (
        <div
          role="alert"
          className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-700 dark:text-amber-300 flex items-center justify-center gap-3"
        >
          <span>Connection issue while refreshing your admin session.</span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="underline font-semibold hover:text-amber-900 dark:hover:text-amber-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}
      <Outlet />
    </>
  );
};

const RootRedirect: React.FC = () => {
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  if (isAuthenticated && user?.role === 'ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }
  return <Navigate to="/login" replace />;
};

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<AdminLayout />}>
                <Route index element={<OverviewPage />} />
                <Route path="users" element={<UserManagementPage />} />
                <Route path="words" element={<WordLibraryPage />} />
                <Route path="decks" element={<DeckManagementPage />} />
                <Route path="moderation" element={<ModerationPage />} />
                <Route path="audit" element={<AuditLogPage />} />
                <Route path="trash" element={<TrashPage />} />
                <Route path="config" element={<SystemConfigPage />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>

            <Route path="/" element={<RootRedirect />} />
            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </Suspense>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
