import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../store';
import { can, Module, Role } from '../lib/permissions';

/**
 * Frontend route protection:
 *  - no token        -> /login (and come back after login)
 *  - wrong role      -> /unauthorized
 * The backend checks the same rules again on every request.
 */
export function ProtectedRoute({ roles, module }: { roles?: Role[]; module?: Module }) {
  const { token, user } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user && roles && !roles.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  if (user && module && !can(user.role, module, 'view')) return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

/** Only for guests (login/register). Logged-in users go to the dashboard. */
export function GuestRoute() {
  const token = useAppSelector((s) => s.auth.token);
  return token ? <Navigate to="/dashboard" replace /> : <Outlet />;
}
