/**
 * Same permission matrix as the backend (backend/src/domain/permissions.ts).
 * The frontend uses it only to hide menus and buttons; the server still checks every request.
 */
export type Role = 'super_admin' | 'fleet_manager' | 'dispatcher' | 'driver' | 'maintenance_staff' | 'accountant' | 'applicant';
export type Action = 'view' | 'create' | 'update' | 'delete' | 'approve' | 'assign' | 'status' | 'export';
export type Module =
  | 'companies' | 'users' | 'vehicleTypes' | 'vehicles' | 'drivers' | 'accidents' | 'trips' | 'deliveries'
  | 'expenses' | 'fuelLogs' | 'suppliers' | 'maintenance' | 'reports' | 'auditLogs' | 'dashboard' | 'notifications' | 'applications';

const SA: Role = 'super_admin', FM: Role = 'fleet_manager', DS: Role = 'dispatcher', DR: Role = 'driver', MS: Role = 'maintenance_staff', AC: Role = 'accountant', AP: Role = 'applicant';
const ALL: Role[] = [SA, FM, DS, DR, MS, AC]; // the six working roles (applicants are not included)

export const PERMISSIONS: Record<Module, Partial<Record<Action, Role[]>>> = {
  companies: { view: [SA], create: [SA], update: [SA], delete: [SA] },
  users: { view: [SA], create: [SA], update: [SA], delete: [SA] },
  vehicleTypes: { view: [SA, FM, DS, MS, AC], create: [SA, FM], update: [SA, FM], delete: [SA, FM] },
  vehicles: { view: [SA, FM, DS, MS, AC], create: [SA, FM], update: [SA, FM], delete: [SA, FM] },
  drivers: { view: [SA, FM, DS, AC], create: [SA, FM], update: [SA, FM], delete: [SA, FM] },
  accidents: { view: [SA, FM, DS], create: [SA, FM, DS], update: [SA, FM], delete: [SA, FM] },
  trips: { view: [SA, FM, DS, DR, AC], create: [SA, FM, DS], update: [SA, FM, DS], delete: [SA, FM], assign: [SA, FM, DS], status: [SA, FM, DS, DR] },
  deliveries: { view: [SA, FM, DS, DR], create: [SA, FM, DS], update: [SA, FM, DS, DR], delete: [SA, FM, DS] },
  expenses: { view: [SA, FM, DR, AC], create: [SA, FM, DR, AC], update: [SA, DR, AC], delete: [SA, AC], approve: [SA, AC] },
  fuelLogs: { view: [SA, FM, AC], create: [SA, FM, AC], update: [SA, FM, AC], delete: [SA, AC] },
  suppliers: { view: [SA, FM, MS, AC], create: [SA, FM, AC], update: [SA, FM, AC], delete: [SA, FM] },
  maintenance: { view: [SA, FM, DR, MS], create: [SA, FM, DR, MS], update: [SA, FM, MS], delete: [SA, FM], status: [SA, FM, MS] },
  reports: { view: [SA, FM, AC], export: [SA, FM, AC] },
  auditLogs: { view: [SA] },
  dashboard: { view: ALL },
  notifications: { view: [...ALL, AP], update: [...ALL, AP] },
  applications: { view: [SA], update: [SA], create: [AP] },
};

export function can(role: Role | undefined | null, module: Module, action: Action = 'view'): boolean {
  if (!role) return false;
  return PERMISSIONS[module]?.[action]?.includes(role) ?? false;
}

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: 'Super Admin',
  fleet_manager: 'Fleet Manager',
  dispatcher: 'Dispatcher',
  driver: 'Driver',
  maintenance_staff: 'Maintenance Staff',
  accountant: 'Accountant',
  applicant: 'Applicant',
};

/** Where a logged-in person lands: applicants go to the Apply page, everyone else to the dashboard. */
export const homePath = (role?: Role | null) => (role === 'applicant' ? '/apply' : '/dashboard');
