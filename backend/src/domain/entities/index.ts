export * from './Company';
export * from './Role';
export * from './User';
export * from './VehicleType';
export * from './Vehicle';
export * from './Driver';
export * from './AccidentRecord';
export * from './Trip';
export * from './Delivery';
export * from './Expense';
export * from './FuelLog';
export * from './Supplier';
export * from './Maintenance';
export * from './Notification';
export * from './AuditLog';
export * from './RoleApplication';

import { Company } from './Company';
import { Role } from './Role';
import { User } from './User';
import { VehicleType } from './VehicleType';
import { Vehicle } from './Vehicle';
import { Driver } from './Driver';
import { AccidentRecord } from './AccidentRecord';
import { Trip } from './Trip';
import { Delivery } from './Delivery';
import { Expense } from './Expense';
import { FuelLog } from './FuelLog';
import { Supplier } from './Supplier';
import { Maintenance } from './Maintenance';
import { Notification } from './Notification';
import { RoleApplication } from './RoleApplication';
import { AuditLog } from './AuditLog';

export const ENTITIES = [
  Company, Role, User, VehicleType, Vehicle, Driver, AccidentRecord, Trip,
  Delivery, Expense, FuelLog, Supplier, Maintenance, Notification, AuditLog, RoleApplication,
];
