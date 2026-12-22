import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { FullPageLoader } from './LoadingSkeleton.jsx';

export default function RoleBasedRoute({ allowedRoles = [], children }) {
  const { profile, loading } = useAuth();

  if (loading) {
    return <FullPageLoader label="Checking permissions..." />;
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    const fallbackPath = profile.role === 'admin' ? '/admin' : '/chat';
    return <Navigate to={fallbackPath} replace />;
  }

  return children;
}
