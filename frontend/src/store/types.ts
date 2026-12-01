/** Shapes of the API records used in the UI. */
export type VehicleStatus = 'available' | 'on_trip' | 'maintenance';
export type TripStatus = 'pending' | 'assigned' | 'in_transit' | 'delayed' | 'delivered' | 'cancelled';

export interface VehicleType { id: number; name: string; description: string | null; capacityKg: number; vehicleCount?: number }

export interface ServiceInfo { nextServiceDate: string | null; nextServiceKm: number; daysLeft: number | null; kmLeft: number; isDue: boolean; isDueSoon: boolean }

export interface Vehicle {
  id: number; registrationNumber: string; brand: string; model: string; year: number | null;
  vehicleTypeId: number; vehicleType?: VehicleType; purchaseDate: string | null; status: VehicleStatus;
  insuranceExpiry: string | null; registrationExpiry: string | null; odometerKm: number;
  serviceIntervalKm: number; serviceIntervalDays: number; lastServiceDate: string | null; lastServiceOdometerKm: number;
  notes: string | null; service?: ServiceInfo;
}

export interface Driver {
  id: number; userId: number | null; user?: { id: number; email: string; isActive: boolean } | null;
  fullName: string; phone: string; cnic: string | null; licenseNumber: string; licenseExpiry: string;
  address: string | null; status: 'available' | 'on_trip' | 'off_duty'; assignedVehicleId: number | null;
  assignedVehicle?: Vehicle | null; joinedAt: string | null; licenseDaysLeft?: number; licenseStatus?: 'valid' | 'expiring' | 'expired';
}

export interface Delivery {
  id: number; tripId: number; trip?: Trip; customerName: string; customerPhone: string | null; address: string;
  cargoDescription: string | null; weightKg: number; status: 'pending' | 'delivered' | 'failed';
  receivedBy: string | null; deliveredAt: string | null; proofNotes: string | null;
}

export interface Expense {
  id: number; tripId: number | null; trip?: Trip | null; vehicleId: number | null; vehicle?: Vehicle | null;
  type: 'fuel' | 'toll' | 'driver_allowance' | 'repair' | 'other'; amount: number; description: string | null;
  receiptNote: string | null; expenseDate: string; status: 'pending' | 'approved' | 'rejected';
  submittedById: number; submittedBy?: { id: number; name: string }; reviewedBy?: { id: number; name: string } | null;
  reviewedAt: string | null; rejectionReason: string | null;
}

export interface AuditEntry {
  id: number; action: string; entity: string; entityId: string | null; createdAt: string;
  oldValues: Record<string, unknown> | null; newValues: Record<string, unknown> | null; user?: { id: number; name: string; email?: string } | null; ipAddress?: string | null;
}

export interface Costs { revenue: number; byType: Record<string, number>; totalCost: number; pendingAmount: number; profit: number; margin: number }

export interface Trip {
  id: number; tripNumber: string; status: TripStatus; origin: string; destination: string;
  originLat: number | null; originLng: number | null; destinationLat: number | null; destinationLng: number | null;
  currentLocation: string | null; cargoDescription: string | null; cargoWeightKg: number;
  requiredVehicleTypeId: number | null; requiredVehicleType?: VehicleType | null;
  vehicleId: number | null; vehicle?: Vehicle | null; driverId: number | null; driver?: Driver | null;
  scheduledAt: string; expectedDeliveryAt: string | null; assignedAt: string | null; startedAt: string | null;
  deliveredAt: string | null; cancelledAt: string | null; distanceKm: number; revenue: number;
  delayReason: string | null; cancelReason: string | null; notes: string | null; createdAt: string;
  deliveries?: Delivery[]; expenses?: Expense[]; costs?: Costs; timeline?: AuditEntry[]; durationHours?: number | null; onTime?: boolean | null;
}

export interface FuelLog {
  id: number; vehicleId: number; vehicle?: Vehicle; tripId: number | null; trip?: Trip | null; supplierId: number | null;
  supplier?: Supplier | null; litres: number; pricePerLitre: number; totalCost: number; odometerKm: number; filledAt: string; notes: string | null;
}

export interface Supplier { id: number; name: string; type: 'fuel' | 'service' | 'parts' | 'other'; phone: string | null; email: string | null; address: string | null; isActive: boolean }

export interface Maintenance {
  id: number; vehicleId: number; vehicle?: Vehicle; type: string; title: string; description: string | null;
  status: 'requested' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled'; priority: 'low' | 'medium' | 'high';
  requestedBy?: { id: number; name: string } | null; assignedTo?: { id: number; name: string } | null; assignedToId: number | null;
  supplierId: number | null; supplier?: Supplier | null; scheduledDate: string | null; completedDate: string | null;
  cost: number; odometerKm: number | null; notes: string | null; createdAt: string;
}

export interface Accident {
  id: number; driverId: number; driver?: Driver; vehicleId: number; vehicle?: Vehicle; tripId: number | null; trip?: Trip | null;
  occurredAt: string; location: string | null; description: string; severity: 'minor' | 'major' | 'critical'; damageCost: number;
}

export interface UserRow { id: number; name: string; email: string; phone: string | null; role: string; companyId: number; isActive: boolean; lastLoginAt: string | null }

export interface Company { id: number; name: string; code: string; address: string | null; phone: string | null; city: string; isActive: boolean; userCount?: number }

export interface Notification { id: number; type: string; title: string; message: string; link: string | null; isRead: boolean; createdAt: string }
