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

const ProtectedRoute: React.FC = () => {
  const dispatch = useDispatch();
  const { isAuthenticated, user, token } = useSelector((state: RootState) => state.auth);
  const { data: meData, isError, isLoading } = useGetMeQuery(undefined, {
    skip: !isAuthenticated || !token,
  });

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
    if (isError) {
      dispatch(logout());
      dispatch(dashboardApi.util.resetApiState());
    }
  }, [isError, dispatch]);

  if (!isAuthenticated || !token) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role && user.role !== 'ADMIN') {
    return <Navigate to="/login" replace />;
  }

  if (isLoading && !user) {
    return <PageLoader />;
  }

  return <Outlet />;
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
