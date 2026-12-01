import { TripStatus, MaintenanceStatus } from './enums';

/**
 * Trip status machine. Only these moves are allowed:
 *   pending -> assigned -> in_transit -> delivered
 *   in_transit <-> delayed, delayed -> delivered
 *   pending / assigned / in_transit / delayed -> cancelled
 */
export const TRIP_TRANSITIONS: Record<TripStatus, TripStatus[]> = {
  [TripStatus.PENDING]: [TripStatus.ASSIGNED, TripStatus.CANCELLED],
  [TripStatus.ASSIGNED]: [TripStatus.IN_TRANSIT, TripStatus.CANCELLED],
  [TripStatus.IN_TRANSIT]: [TripStatus.DELIVERED, TripStatus.DELAYED, TripStatus.CANCELLED],
  [TripStatus.DELAYED]: [TripStatus.IN_TRANSIT, TripStatus.DELIVERED, TripStatus.CANCELLED],
  [TripStatus.DELIVERED]: [],
  [TripStatus.CANCELLED]: [],
};

export function canTransition(from: TripStatus, to: TripStatus): boolean {
  return TRIP_TRANSITIONS[from].includes(to);
}

/** Statuses a driver may set on their own trip. */
export const DRIVER_ALLOWED_STATUSES = [TripStatus.IN_TRANSIT, TripStatus.DELAYED, TripStatus.DELIVERED];

export const MAINTENANCE_TRANSITIONS: Record<MaintenanceStatus, MaintenanceStatus[]> = {
  [MaintenanceStatus.REQUESTED]: [MaintenanceStatus.SCHEDULED, MaintenanceStatus.IN_PROGRESS, MaintenanceStatus.CANCELLED],
  [MaintenanceStatus.SCHEDULED]: [MaintenanceStatus.IN_PROGRESS, MaintenanceStatus.CANCELLED],
  [MaintenanceStatus.IN_PROGRESS]: [MaintenanceStatus.COMPLETED],
  [MaintenanceStatus.COMPLETED]: [],
  [MaintenanceStatus.CANCELLED]: [],
};

/** True when the licence is still valid on the given date. */
export function isLicenseValid(licenseExpiry: string | Date, onDate: Date = new Date()): boolean {
  const expiry = new Date(licenseExpiry);
  expiry.setHours(23, 59, 59, 999);
  return expiry.getTime() >= onDate.getTime();
}

export function daysUntil(date: string | Date, from: Date = new Date()): number {
  const d = new Date(date);
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}
