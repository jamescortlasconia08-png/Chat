import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { FullPageLoader } from './LoadingSkeleton.jsx';

export default function ProtectedRoute({ children }) {
  const { user, profile, loading, isConfigured } = useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return <FullPageLoader label="Verifying your session..." />;
  }

  if (!user || !profile) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
