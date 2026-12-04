import { z } from 'zod';
import {
  AccidentSeverity, DeliveryStatus, DriverStatus, ExpenseType, MaintenanceStatus, MaintenanceType,
  Priority, RoleName, SupplierType, TripStatus, VehicleStatus,
} from '../../domain/enums';

/**
 * Request validation (zod). One schema per create/update body.
 * Update schemas are `.partial()` versions of the create schemas.
 */
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Use YYYY-MM-DD');
const optDate = date.nullable().optional();
const optText = (max: number) => z.string().trim().max(max).nullable().optional();
const id = z.coerce.number().int().positive();
const optId = id.nullable().optional();
const money = z.coerce.number().min(0).max(1_000_000_000);

export const idParam = z.object({ id });

// ---------- auth ----------
export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(150),
  password: z.string().min(6).max(100),
  phone: optText(30),
  companyCode: z.string().trim().max(50).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: optText(30),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

// ---------- companies & users ----------
export const companySchema = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().toUpperCase().min(2).max(50),
  address: optText(255),
  phone: optText(30),
  city: z.string().trim().max(80).optional(),
  isActive: z.boolean().optional(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(150),
  password: z.string().min(6).max(100),
  phone: optText(30),
  role: z.nativeEnum(RoleName),
  isActive: z.boolean().optional(),
  companyId: optId,
});
export const userUpdateSchema = userCreateSchema.partial().extend({ password: z.string().min(6).max(100).optional() });


// ---------- role applications ----------
/** Posts a person may apply for (everything except Super Admin and applicant itself). */
export const APPLY_ROLES = [RoleName.FLEET_MANAGER, RoleName.DISPATCHER, RoleName.DRIVER, RoleName.MAINTENANCE_STAFF, RoleName.ACCOUNTANT] as const;

export const applicationSchema = z
  .object({
    requestedRole: z.enum(APPLY_ROLES),
    phone: optText(30),
    cnic: optText(20),
    licenseNumber: optText(40),
    licenseExpiry: optDate,
    message: optText(1000),
  })
  .superRefine((v, ctx) => {
    if (v.requestedRole !== RoleName.DRIVER) return;
    if (!v.licenseNumber) ctx.addIssue({ code: 'custom', path: ['licenseNumber'], message: 'Licence number is required for drivers' });
    if (!v.licenseExpiry) ctx.addIssue({ code: 'custom', path: ['licenseExpiry'], message: 'Licence expiry date is required for drivers' });
  });

export const applicationDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  /** Role to give when approving. Empty = the role the person asked for. */
  role: z.enum(APPLY_ROLES).optional(),
  note: optText(500),
  // Only used if the admin approves as driver and the applicant did not give licence details
  licenseNumber: optText(40),
  licenseExpiry: optDate,
});

// ---------- fleet ----------
export const vehicleTypeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: optText(255),
  capacityKg: z.coerce.number().int().min(0).max(100000).default(0),
});

export const vehicleSchema = z.object({
  registrationNumber: z.string().trim().toUpperCase().min(3).max(30),
  brand: z.string().trim().min(1).max(60),
  model: z.string().trim().min(1).max(60),
  year: z.coerce.number().int().min(1970).max(2100).nullable().optional(),
  vehicleTypeId: id,
  purchaseDate: optDate,
  status: z.nativeEnum(VehicleStatus).optional(),
  insuranceExpiry: optDate,
  registrationExpiry: optDate,
  odometerKm: z.coerce.number().int().min(0).optional(),
  serviceIntervalKm: z.coerce.number().int().min(500).max(100000).optional(),
  serviceIntervalDays: z.coerce.number().int().min(7).max(1000).optional(),
  lastServiceDate: optDate,
  lastServiceOdometerKm: z.coerce.number().int().min(0).optional(),
  notes: optText(2000),
});

export const driverSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(30),
  cnic: optText(20),
  licenseNumber: z.string().trim().toUpperCase().min(3).max(40),
  licenseExpiry: date,
  address: optText(255),
  status: z.nativeEnum(DriverStatus).optional(),
  assignedVehicleId: optId,
  joinedAt: optDate,
  userId: optId,
  // Optional: create a login account for the driver in the same request
  email: z.string().trim().toLowerCase().email().optional(),
  password: z.string().min(6).max(100).optional(),
});

export const accidentSchema = z.object({
  driverId: id,
  vehicleId: id,
  tripId: optId,
  occurredAt: date,
  location: optText(150),
  description: z.string().trim().min(3).max(2000),
  severity: z.nativeEnum(AccidentSeverity).default(AccidentSeverity.MINOR),
  damageCost: money.default(0),
});

// ---------- trips & deliveries ----------
export const deliverySchema = z.object({
  tripId: id,
  customerName: z.string().trim().min(2).max(120),
  customerPhone: optText(30),
  address: z.string().trim().min(3).max(255),
  cargoDescription: optText(255),
  weightKg: z.coerce.number().int().min(0).default(0),
  status: z.nativeEnum(DeliveryStatus).optional(),
  receivedBy: optText(120),
  deliveredAt: z.coerce.date().nullable().optional(),
  proofNotes: optText(2000),
});

const coord = z.coerce.number().min(-180).max(180).nullable().optional();

export const tripCreateSchema = z.object({
  origin: z.string().trim().min(2).max(150),
  destination: z.string().trim().min(2).max(150),
  originLat: coord,
  originLng: coord,
  destinationLat: coord,
  destinationLng: coord,
  cargoDescription: optText(255),
  cargoWeightKg: z.coerce.number().int().min(0).default(0),
  requiredVehicleTypeId: optId,
  scheduledAt: z.coerce.date(),
  expectedDeliveryAt: z.coerce.date().nullable().optional(),
  distanceKm: z.coerce.number().min(0).default(0),
  revenue: money.default(0),
  notes: optText(2000),
  // The first delivery (customer) can be created together with the order
  delivery: deliverySchema.omit({ tripId: true, status: true, receivedBy: true, deliveredAt: true, proofNotes: true }).optional(),
});
export const tripUpdateSchema = tripCreateSchema.omit({ delivery: true }).partial();

export const assignSchema = z.object({ vehicleId: id, driverId: id });

export const tripStatusSchema = z.object({
  status: z.nativeEnum(TripStatus),
  currentLocation: optText(150),
  reason: optText(255),
  // Optional proof when delivering
  receivedBy: optText(120),
  proofNotes: optText(2000),
});

export const locationSchema = z.object({ currentLocation: z.string().trim().min(2).max(150) });

// ---------- money ----------
export const expenseSchema = z.object({
  tripId: optId,
  vehicleId: optId,
  type: z.nativeEnum(ExpenseType),
  amount: money.refine((v) => v > 0, 'Amount must be more than 0'),
  description: optText(255),
  receiptNote: optText(255),
  expenseDate: date,
});

export const expenseReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  rejectionReason: optText(255),
});

export const fuelLogSchema = z.object({
  vehicleId: id,
  tripId: optId,
  supplierId: optId,
  litres: z.coerce.number().positive().max(2000),
  pricePerLitre: z.coerce.number().positive().max(10000),
  odometerKm: z.coerce.number().int().min(0),
  filledAt: date,
  notes: optText(255),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.nativeEnum(SupplierType).default(SupplierType.OTHER),
  phone: optText(30),
  email: z.string().trim().email().max(150).nullable().optional().or(z.literal('')),
  address: optText(255),
  isActive: z.boolean().optional(),
});

// ---------- maintenance ----------
export const maintenanceSchema = z.object({
  vehicleId: id,
  type: z.nativeEnum(MaintenanceType),
  title: z.string().trim().min(3).max(150),
  description: optText(2000),
  priority: z.nativeEnum(Priority).default(Priority.MEDIUM),
  assignedToId: optId,
  supplierId: optId,
  scheduledDate: optDate,
  cost: money.default(0),
  odometerKm: z.coerce.number().int().min(0).nullable().optional(),
  notes: optText(2000),
});
export const maintenanceUpdateSchema = maintenanceSchema.partial();

export const maintenanceStatusSchema = z.object({
  status: z.nativeEnum(MaintenanceStatus),
  scheduledDate: optDate,
  completedDate: optDate,
  cost: money.optional(),
  odometerKm: z.coerce.number().int().min(0).nullable().optional(),
  notes: optText(2000),
});
