import { createResource } from './createResource';
import type {
  Accident, AuditEntry, Company, Delivery, Driver, Expense, FuelLog, Maintenance, Supplier, Trip, UserRow, Vehicle, VehicleType,
} from './types';

/** One slice per module. Each has fetchList / fetchOne / createItem / updateItem / removeItem. */
export const vehiclesRes = createResource<Vehicle>('vehicles', '/vehicles');
export const vehicleTypesRes = createResource<VehicleType>('vehicleTypes', '/vehicle-types');
export const driversRes = createResource<Driver>('drivers', '/drivers');
export const accidentsRes = createResource<Accident>('accidents', '/accidents');
export const tripsRes = createResource<Trip>('trips', '/trips');
export const deliveriesRes = createResource<Delivery>('deliveries', '/deliveries');
export const expensesRes = createResource<Expense>('expenses', '/expenses');
export const fuelRes = createResource<FuelLog>('fuel', '/fuel-logs');
export const suppliersRes = createResource<Supplier>('suppliers', '/suppliers');
export const maintenanceRes = createResource<Maintenance>('maintenance', '/maintenance');
export const usersRes = createResource<UserRow>('users', '/users');
export const companiesRes = createResource<Company>('companies', '/companies');
export const auditRes = createResource<AuditEntry>('audit', '/audit-logs');

export const RESOURCES = [
  vehiclesRes, vehicleTypesRes, driversRes, accidentsRes, tripsRes, deliveriesRes, expensesRes,
  fuelRes, suppliersRes, maintenanceRes, usersRes, companiesRes, auditRes,
];
