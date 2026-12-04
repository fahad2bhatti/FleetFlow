import { RoleName } from './enums';

/**
 * Permission matrix: module -> action -> roles allowed.
 * The backend `permit(module, action)` middleware reads this table,
 * and the frontend keeps an identical copy to hide menus and buttons.
 */
export type Action = 'view' | 'create' | 'update' | 'delete' | 'approve' | 'assign' | 'status' | 'export';

export type Module =
  | 'companies'
  | 'users'
  | 'vehicleTypes'
  | 'vehicles'
  | 'drivers'
  | 'accidents'
  | 'trips'
  | 'deliveries'
  | 'expenses'
  | 'fuelLogs'
  | 'suppliers'
  | 'maintenance'
  | 'reports'
  | 'auditLogs'
  | 'dashboard'
  | 'notifications'
  | 'applications';

const { SUPER_ADMIN: SA, FLEET_MANAGER: FM, DISPATCHER: DS, DRIVER: DR, MAINTENANCE_STAFF: MS, ACCOUNTANT: AC, APPLICANT: AP } = RoleName;
const ALL = [SA, FM, DS, DR, MS, AC]; // the six working roles (applicants are not included)

export const PERMISSIONS: Record<Module, Partial<Record<Action, RoleName[]>>> = {
  companies: { view: [SA], create: [SA], update: [SA], delete: [SA] },
  users: { view: [SA], create: [SA], update: [SA], delete: [SA] },
  vehicleTypes: { view: [SA, FM, DS, MS, AC], create: [SA, FM], update: [SA, FM], delete: [SA, FM] },
  vehicles: { view: [SA, FM, DS, MS, AC], create: [SA, FM], update: [SA, FM], delete: [SA, FM] },
  drivers: { view: [SA, FM, DS, AC], create: [SA, FM], update: [SA, FM], delete: [SA, FM] },
  accidents: { view: [SA, FM, DS], create: [SA, FM, DS], update: [SA, FM], delete: [SA, FM] },
  trips: {
    view: ALL.filter((r) => r !== MS),
    create: [SA, FM, DS],
    update: [SA, FM, DS],
    delete: [SA, FM],
    assign: [SA, FM, DS],
    status: [SA, FM, DS, DR],
  },
  deliveries: { view: [SA, FM, DS, DR], create: [SA, FM, DS], update: [SA, FM, DS, DR], delete: [SA, FM, DS] },
  expenses: { view: [SA, FM, DR, AC], create: [SA, FM, DR, AC], update: [SA, DR, AC], delete: [SA, AC], approve: [SA, AC] },
  fuelLogs: { view: [SA, FM, AC], create: [SA, FM, AC], update: [SA, FM, AC], delete: [SA, AC] },
  suppliers: { view: [SA, FM, MS, AC], create: [SA, FM, AC], update: [SA, FM, AC], delete: [SA, FM] },
  maintenance: { view: [SA, FM, DR, MS], create: [SA, FM, DR, MS], update: [SA, FM, MS], delete: [SA, FM], status: [SA, FM, MS] },
  reports: { view: [SA, FM, AC], export: [SA, FM, AC] },
  auditLogs: { view: [SA] },
  dashboard: { view: ALL },
  notifications: { view: [...ALL, AP], update: [...ALL, AP] },
  // apply = applicant sends a request; view/update = Super Admin reviews and decides
  applications: { view: [SA], update: [SA], create: [AP] },
};

export function can(role: RoleName, module: Module, action: Action): boolean {
  return PERMISSIONS[module]?.[action]?.includes(role) ?? false;
}
