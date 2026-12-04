import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ApplicantRoute, GuestRoute, ProtectedRoute, WorkRoute } from './components/ProtectedRoute';
import { Skeleton } from './components/ui';
import Landing from './pages/Landing';
import { Login, Register } from './pages/Auth';
import { NotFound, Unauthorized } from './pages/Errors';

// Pages are loaded on demand to keep the first load small
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Vehicles = lazy(() => import('./pages/Vehicles'));
const VehicleDetail = lazy(() => import('./pages/VehicleDetail'));
const Drivers = lazy(() => import('./pages/Drivers'));
const DriverDetail = lazy(() => import('./pages/DriverDetail'));
const Trips = lazy(() => import('./pages/Trips'));
const TripDetail = lazy(() => import('./pages/TripDetail'));
const Deliveries = lazy(() => import('./pages/Deliveries'));
const Expenses = lazy(() => import('./pages/Expenses'));
const FuelLogs = lazy(() => import('./pages/FuelLogs'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const VehicleTypes = lazy(() => import('./pages/VehicleTypes'));
const Accidents = lazy(() => import('./pages/Accidents'));
const Maintenance = lazy(() => import('./pages/Maintenance'));
const Reports = lazy(() => import('./pages/Reports'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Users = lazy(() => import('./pages/Users'));
const Companies = lazy(() => import('./pages/Companies'));
const AuditLogs = lazy(() => import('./pages/AuditLogs'));
const Profile = lazy(() => import('./pages/Profile'));
const RoleGuide = lazy(() => import('./pages/RoleGuide'));
const Apply = lazy(() => import('./pages/Apply'));
const Applications = lazy(() => import('./pages/Applications'));

const Loading = () => (
  <div className="card">
    <Skeleton rows={8} />
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Landing />} />

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Applicants (new accounts) only see the Apply page */}
        <Route element={<ApplicantRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/apply" element={<Apply />} />
          </Route>
        </Route>

        {/* Everything below needs a valid login */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/profile" element={<Profile />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route element={<WorkRoute />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/roles" element={<RoleGuide />} />
              <Route path="/roles/:role" element={<RoleGuide />} />
            </Route>

            <Route element={<ProtectedRoute module="trips" />}>
              <Route path="/trips" element={<Trips />} />
              <Route path="/trips/:id" element={<TripDetail />} />
            </Route>
            <Route element={<ProtectedRoute module="deliveries" />}>
              <Route path="/deliveries" element={<Deliveries />} />
            </Route>
            <Route element={<ProtectedRoute module="vehicles" />}>
              <Route path="/vehicles" element={<Vehicles />} />
              <Route path="/vehicles/:id" element={<VehicleDetail />} />
            </Route>
            <Route element={<ProtectedRoute module="drivers" />}>
              <Route path="/drivers" element={<Drivers />} />
              <Route path="/drivers/:id" element={<DriverDetail />} />
            </Route>
            <Route element={<ProtectedRoute module="vehicleTypes" />}>
              <Route path="/vehicle-types" element={<VehicleTypes />} />
            </Route>
            <Route element={<ProtectedRoute module="accidents" />}>
              <Route path="/accidents" element={<Accidents />} />
            </Route>
            <Route element={<ProtectedRoute module="expenses" />}>
              <Route path="/expenses" element={<Expenses />} />
            </Route>
            <Route element={<ProtectedRoute module="fuelLogs" />}>
              <Route path="/fuel-logs" element={<FuelLogs />} />
            </Route>
            <Route element={<ProtectedRoute module="suppliers" />}>
              <Route path="/suppliers" element={<Suppliers />} />
            </Route>
            <Route element={<ProtectedRoute module="maintenance" />}>
              <Route path="/maintenance" element={<Maintenance />} />
            </Route>
            <Route element={<ProtectedRoute module="reports" />}>
              <Route path="/reports" element={<Reports />} />
            </Route>
            <Route element={<ProtectedRoute roles={['super_admin']} />}>
              <Route path="/users" element={<Users />} />
              <Route path="/applications" element={<Applications />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/audit-logs" element={<AuditLogs />} />
            </Route>
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
