import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '../store';
import { can, homePath, Module, Role } from '../lib/permissions';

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

/** Only for guests (login/register). Logged-in users go to their home page. */
export function GuestRoute() {
  const { token, user } = useAppSelector((s) => s.auth);
  return token ? <Navigate to={homePath(user?.role)} replace /> : <Outlet />;
}

/** Applicants only (the Apply page). Anyone with a real role goes to the dashboard. */
export function ApplicantRoute() {
  const { token, user } = useAppSelector((s) => s.auth);
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user && user.role !== 'applicant') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

/** Wraps the dashboard: applicants have no dashboard, so they are sent to /apply. */
export function WorkRoute() {
  const user = useAppSelector((s) => s.auth.user);
  if (user?.role === 'applicant') return <Navigate to="/apply" replace />;
  return <Outlet />;
}
