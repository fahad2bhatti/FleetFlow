// All fixed value lists used by the system. Stored as PostgreSQL enums.

export enum RoleName {
  SUPER_ADMIN = 'super_admin',
  FLEET_MANAGER = 'fleet_manager',
  DISPATCHER = 'dispatcher',
  DRIVER = 'driver',
  MAINTENANCE_STAFF = 'maintenance_staff',
  ACCOUNTANT = 'accountant',
  /** Self-registered account waiting for an admin to give it a real role. */
  APPLICANT = 'applicant',
}

export enum VehicleStatus {
  AVAILABLE = 'available',
  ON_TRIP = 'on_trip',
  MAINTENANCE = 'maintenance',
}

export enum DriverStatus {
  AVAILABLE = 'available',
  ON_TRIP = 'on_trip',
  OFF_DUTY = 'off_duty',
}

export enum TripStatus {
  PENDING = 'pending',
  ASSIGNED = 'assigned',
  IN_TRANSIT = 'in_transit',
  DELAYED = 'delayed',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
}

export enum DeliveryStatus {
  PENDING = 'pending',
  DELIVERED = 'delivered',
  FAILED = 'failed',
}

export enum ExpenseType {
  FUEL = 'fuel',
  TOLL = 'toll',
  DRIVER_ALLOWANCE = 'driver_allowance',
  REPAIR = 'repair',
  OTHER = 'other',
}

export enum ExpenseStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

export enum MaintenanceType {
  SERVICE = 'service',
  OIL_CHANGE = 'oil_change',
  TIRE_REPLACEMENT = 'tire_replacement',
  REPAIR = 'repair',
  INSPECTION = 'inspection',
}

export enum MaintenanceStatus {
  REQUESTED = 'requested',
  SCHEDULED = 'scheduled',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum Priority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

export enum SupplierType {
  FUEL = 'fuel',
  SERVICE = 'service',
  PARTS = 'parts',
  OTHER = 'other',
}

export enum AccidentSeverity {
  MINOR = 'minor',
  MAJOR = 'major',
  CRITICAL = 'critical',
}

export enum NotificationType {
  LICENSE_EXPIRY = 'license_expiry',
  INSURANCE_EXPIRY = 'insurance_expiry',
  REGISTRATION_EXPIRY = 'registration_expiry',
  SERVICE_DUE = 'service_due',
  TRIP_ASSIGNED = 'trip_assigned',
  TRIP_STATUS = 'trip_status',
  EXPENSE_SUBMITTED = 'expense_submitted',
  EXPENSE_REVIEWED = 'expense_reviewed',
  ROLE_APPLICATION = 'role_application',
  MAINTENANCE_REQUEST = 'maintenance_request',
  SYSTEM = 'system',
}

/** Trip statuses that keep a vehicle/driver busy. */
export const ACTIVE_TRIP_STATUSES = [TripStatus.ASSIGNED, TripStatus.IN_TRANSIT, TripStatus.DELAYED];

export enum ApplicationStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}
