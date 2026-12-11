import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAppSelector } from '../store/store';
import { UserRole } from '../types';
import { getHomeRouteForRole } from '../utils/format';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, initialized, accessToken } = useAppSelector((s) => s.auth);
  const location = useLocation();
  const hasToken = Boolean(accessToken || localStorage.getItem('sd_access_token'));

  if (!initialized && hasToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFDF5]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#166534] border-t-transparent" />
      </div>
    );
  }

  if (!user || !hasToken) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }

  return <>{children}</>;
}
