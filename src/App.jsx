import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { FullPageLoader } from './components/LoadingSkeleton.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RoleBasedRoute from './components/RoleBasedRoute.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import AdminChatPage from './pages/AdminChatPage.jsx';
import AdminDashboardPage from './pages/AdminDashboardPage.jsx';
import AdminLayout from './pages/AdminLayout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import UserChatPage from './pages/UserChatPage.jsx';

function RootRedirect() {
  const { user, profile, loading, isConfigured } = useAuth();

  if (!isConfigured) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return <FullPageLoader label="Loading workspace..." />;
  }

  if (!user || !profile) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={profile.role === 'admin' ? '/admin' : '/chat'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          richColors
          closeButton
          toastOptions={{
            className: 'font-sans text-sm',
          }}
        />

        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Admin-only routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <RoleBasedRoute allowedRoles={['admin']}>
                  <AdminLayout />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminDashboardPage />} />
            <Route path="chat/:userId" element={<AdminChatPage />} />
          </Route>

          {/* Standard User-only route */}
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <RoleBasedRoute allowedRoles={['user']}>
                  <UserChatPage />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
