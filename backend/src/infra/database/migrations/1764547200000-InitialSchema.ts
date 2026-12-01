import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Creates the whole FleetFlow schema: 16 tables, enums, foreign keys and indexes.
 * Run with: npm run migration:run
 */
export class InitialSchema1764547200000 implements MigrationInterface {
  name = 'InitialSchema1764547200000';

  public async up(q: QueryRunner): Promise<void> {
    const ts = `"createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(), "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now()`;

    // ---------- enums ----------
    await q.query(`CREATE TYPE "roles_name_enum" AS ENUM ('super_admin','fleet_manager','dispatcher','driver','maintenance_staff','accountant')`);
    await q.query(`CREATE TYPE "vehicles_status_enum" AS ENUM ('available','on_trip','maintenance')`);
    await q.query(`CREATE TYPE "drivers_status_enum" AS ENUM ('available','on_trip','off_duty')`);
    await q.query(`CREATE TYPE "accident_records_severity_enum" AS ENUM ('minor','major','critical')`);
    await q.query(`CREATE TYPE "trips_status_enum" AS ENUM ('pending','assigned','in_transit','delayed','delivered','cancelled')`);
    await q.query(`CREATE TYPE "deliveries_status_enum" AS ENUM ('pending','delivered','failed')`);
    await q.query(`CREATE TYPE "expenses_type_enum" AS ENUM ('fuel','toll','driver_allowance','repair','other')`);
    await q.query(`CREATE TYPE "expenses_status_enum" AS ENUM ('pending','approved','rejected')`);
    await q.query(`CREATE TYPE "suppliers_type_enum" AS ENUM ('fuel','service','parts','other')`);
    await q.query(`CREATE TYPE "maintenance_type_enum" AS ENUM ('service','oil_change','tire_replacement','repair','inspection')`);
    await q.query(`CREATE TYPE "maintenance_status_enum" AS ENUM ('requested','scheduled','in_progress','completed','cancelled')`);
    await q.query(`CREATE TYPE "maintenance_priority_enum" AS ENUM ('low','medium','high')`);
    await q.query(`CREATE TYPE "notifications_type_enum" AS ENUM ('license_expiry','insurance_expiry','registration_expiry','service_due','trip_assigned','trip_status','expense_submitted','expense_reviewed','maintenance_request','system')`);

    // ---------- tables ----------
    await q.query(`CREATE TABLE "companies" (
      "id" SERIAL PRIMARY KEY,
      "name" VARCHAR(150) NOT NULL,
      "code" VARCHAR(50) NOT NULL,
      "address" VARCHAR(255),
      "phone" VARCHAR(30),
      "city" VARCHAR(80) NOT NULL DEFAULT 'Faisalabad',
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_companies_code" ON "companies" ("code")`);

    await q.query(`CREATE TABLE "roles" (
      "id" SERIAL PRIMARY KEY,
      "name" "roles_name_enum" NOT NULL,
      "description" VARCHAR(255),
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_roles_name" ON "roles" ("name")`);

    await q.query(`CREATE TABLE "users" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "roleId" INT NOT NULL REFERENCES "roles"("id"),
      "name" VARCHAR(120) NOT NULL,
      "email" VARCHAR(150) NOT NULL,
      "passwordHash" VARCHAR(255) NOT NULL,
      "phone" VARCHAR(30),
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      "lastLoginAt" TIMESTAMPTZ,
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_users_email" ON "users" ("email")`);
    await q.query(`CREATE INDEX "IDX_users_company" ON "users" ("companyId")`);

    await q.query(`CREATE TABLE "vehicle_types" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "name" VARCHAR(80) NOT NULL,
      "description" VARCHAR(255),
      "capacityKg" INT NOT NULL DEFAULT 0,
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_vehicle_types_company_name" ON "vehicle_types" ("companyId","name")`);

    await q.query(`CREATE TABLE "vehicles" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "registrationNumber" VARCHAR(30) NOT NULL,
      "brand" VARCHAR(60) NOT NULL,
      "model" VARCHAR(60) NOT NULL,
      "year" INT,
      "vehicleTypeId" INT NOT NULL REFERENCES "vehicle_types"("id") ON DELETE RESTRICT,
      "purchaseDate" DATE,
      "status" "vehicles_status_enum" NOT NULL DEFAULT 'available',
      "insuranceExpiry" DATE,
      "registrationExpiry" DATE,
      "odometerKm" INT NOT NULL DEFAULT 0,
      "serviceIntervalKm" INT NOT NULL DEFAULT 10000,
      "serviceIntervalDays" INT NOT NULL DEFAULT 180,
      "lastServiceDate" DATE,
      "lastServiceOdometerKm" INT NOT NULL DEFAULT 0,
      "notes" TEXT,
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_vehicles_company_reg" ON "vehicles" ("companyId","registrationNumber")`);
    await q.query(`CREATE INDEX "IDX_vehicles_company" ON "vehicles" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_vehicles_status" ON "vehicles" ("status")`);

    await q.query(`CREATE TABLE "drivers" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "userId" INT REFERENCES "users"("id") ON DELETE SET NULL,
      "fullName" VARCHAR(120) NOT NULL,
      "phone" VARCHAR(30) NOT NULL,
      "cnic" VARCHAR(20),
      "licenseNumber" VARCHAR(40) NOT NULL,
      "licenseExpiry" DATE NOT NULL,
      "address" VARCHAR(255),
      "status" "drivers_status_enum" NOT NULL DEFAULT 'available',
      "assignedVehicleId" INT REFERENCES "vehicles"("id") ON DELETE SET NULL,
      "joinedAt" DATE,
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_drivers_company_license" ON "drivers" ("companyId","licenseNumber")`);
    await q.query(`CREATE UNIQUE INDEX "UQ_drivers_user" ON "drivers" ("userId")`);
    await q.query(`CREATE INDEX "IDX_drivers_company" ON "drivers" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_drivers_status" ON "drivers" ("status")`);

    await q.query(`CREATE TABLE "trips" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "tripNumber" VARCHAR(20) NOT NULL,
      "status" "trips_status_enum" NOT NULL DEFAULT 'pending',
      "origin" VARCHAR(150) NOT NULL,
      "destination" VARCHAR(150) NOT NULL,
      "originLat" NUMERIC(9,6),
      "originLng" NUMERIC(9,6),
      "destinationLat" NUMERIC(9,6),
      "destinationLng" NUMERIC(9,6),
      "currentLocation" VARCHAR(150),
      "cargoDescription" VARCHAR(255),
      "cargoWeightKg" INT NOT NULL DEFAULT 0,
      "requiredVehicleTypeId" INT REFERENCES "vehicle_types"("id") ON DELETE SET NULL,
      "vehicleId" INT REFERENCES "vehicles"("id") ON DELETE SET NULL,
      "driverId" INT REFERENCES "drivers"("id") ON DELETE SET NULL,
      "createdById" INT REFERENCES "users"("id") ON DELETE SET NULL,
      "scheduledAt" TIMESTAMPTZ NOT NULL,
      "expectedDeliveryAt" TIMESTAMPTZ,
      "assignedAt" TIMESTAMPTZ,
      "startedAt" TIMESTAMPTZ,
      "deliveredAt" TIMESTAMPTZ,
      "cancelledAt" TIMESTAMPTZ,
      "distanceKm" NUMERIC(10,2) NOT NULL DEFAULT 0,
      "revenue" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "delayReason" VARCHAR(255),
      "cancelReason" VARCHAR(255),
      "notes" TEXT,
      ${ts})`);
    await q.query(`CREATE UNIQUE INDEX "UQ_trips_company_number" ON "trips" ("companyId","tripNumber")`);
    await q.query(`CREATE INDEX "IDX_trips_company" ON "trips" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_trips_status" ON "trips" ("status")`);
    await q.query(`CREATE INDEX "IDX_trips_scheduled" ON "trips" ("scheduledAt")`);
    await q.query(`CREATE INDEX "IDX_trips_vehicle" ON "trips" ("vehicleId")`);
    await q.query(`CREATE INDEX "IDX_trips_driver" ON "trips" ("driverId")`);

    await q.query(`CREATE TABLE "accident_records" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "driverId" INT NOT NULL REFERENCES "drivers"("id") ON DELETE CASCADE,
      "vehicleId" INT NOT NULL REFERENCES "vehicles"("id") ON DELETE CASCADE,
      "tripId" INT REFERENCES "trips"("id") ON DELETE SET NULL,
      "occurredAt" DATE NOT NULL,
      "location" VARCHAR(150),
      "description" TEXT NOT NULL,
      "severity" "accident_records_severity_enum" NOT NULL DEFAULT 'minor',
      "damageCost" NUMERIC(12,2) NOT NULL DEFAULT 0,
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_accidents_company" ON "accident_records" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_accidents_driver" ON "accident_records" ("driverId")`);

    await q.query(`CREATE TABLE "deliveries" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "tripId" INT NOT NULL REFERENCES "trips"("id") ON DELETE CASCADE,
      "customerName" VARCHAR(120) NOT NULL,
      "customerPhone" VARCHAR(30),
      "address" VARCHAR(255) NOT NULL,
      "cargoDescription" VARCHAR(255),
      "weightKg" INT NOT NULL DEFAULT 0,
      "status" "deliveries_status_enum" NOT NULL DEFAULT 'pending',
      "receivedBy" VARCHAR(120),
      "deliveredAt" TIMESTAMPTZ,
      "proofNotes" TEXT,
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_deliveries_company" ON "deliveries" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_deliveries_trip" ON "deliveries" ("tripId")`);

    await q.query(`CREATE TABLE "suppliers" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "name" VARCHAR(120) NOT NULL,
      "type" "suppliers_type_enum" NOT NULL DEFAULT 'other',
      "phone" VARCHAR(30),
      "email" VARCHAR(150),
      "address" VARCHAR(255),
      "isActive" BOOLEAN NOT NULL DEFAULT true,
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_suppliers_company" ON "suppliers" ("companyId")`);

    await q.query(`CREATE TABLE "expenses" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "tripId" INT REFERENCES "trips"("id") ON DELETE CASCADE,
      "vehicleId" INT REFERENCES "vehicles"("id") ON DELETE SET NULL,
      "type" "expenses_type_enum" NOT NULL,
      "amount" NUMERIC(12,2) NOT NULL,
      "description" VARCHAR(255),
      "receiptNote" VARCHAR(255),
      "expenseDate" DATE NOT NULL,
      "status" "expenses_status_enum" NOT NULL DEFAULT 'pending',
      "submittedById" INT NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
      "reviewedById" INT REFERENCES "users"("id") ON DELETE SET NULL,
      "reviewedAt" TIMESTAMPTZ,
      "rejectionReason" VARCHAR(255),
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_expenses_company" ON "expenses" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_expenses_status" ON "expenses" ("status")`);
    await q.query(`CREATE INDEX "IDX_expenses_trip" ON "expenses" ("tripId")`);
    await q.query(`CREATE INDEX "IDX_expenses_date" ON "expenses" ("expenseDate")`);

    await q.query(`CREATE TABLE "fuel_logs" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "vehicleId" INT NOT NULL REFERENCES "vehicles"("id") ON DELETE CASCADE,
      "tripId" INT REFERENCES "trips"("id") ON DELETE SET NULL,
      "supplierId" INT REFERENCES "suppliers"("id") ON DELETE SET NULL,
      "litres" NUMERIC(10,2) NOT NULL,
      "pricePerLitre" NUMERIC(10,2) NOT NULL,
      "totalCost" NUMERIC(12,2) NOT NULL,
      "odometerKm" INT NOT NULL,
      "filledAt" DATE NOT NULL,
      "notes" VARCHAR(255),
      "createdById" INT REFERENCES "users"("id") ON DELETE SET NULL,
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_fuel_logs_company" ON "fuel_logs" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_fuel_logs_vehicle" ON "fuel_logs" ("vehicleId")`);
    await q.query(`CREATE INDEX "IDX_fuel_logs_date" ON "fuel_logs" ("filledAt")`);

    await q.query(`CREATE TABLE "maintenance" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "vehicleId" INT NOT NULL REFERENCES "vehicles"("id") ON DELETE CASCADE,
      "type" "maintenance_type_enum" NOT NULL,
      "title" VARCHAR(150) NOT NULL,
      "description" TEXT,
      "status" "maintenance_status_enum" NOT NULL DEFAULT 'requested',
      "priority" "maintenance_priority_enum" NOT NULL DEFAULT 'medium',
      "requestedById" INT REFERENCES "users"("id") ON DELETE SET NULL,
      "assignedToId" INT REFERENCES "users"("id") ON DELETE SET NULL,
      "supplierId" INT REFERENCES "suppliers"("id") ON DELETE SET NULL,
      "scheduledDate" DATE,
      "completedDate" DATE,
      "cost" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "odometerKm" INT,
      "notes" TEXT,
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_maintenance_company" ON "maintenance" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_maintenance_status" ON "maintenance" ("status")`);
    await q.query(`CREATE INDEX "IDX_maintenance_vehicle" ON "maintenance" ("vehicleId")`);

    await q.query(`CREATE TABLE "notifications" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT NOT NULL REFERENCES "companies"("id") ON DELETE CASCADE,
      "userId" INT NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
      "type" "notifications_type_enum" NOT NULL DEFAULT 'system',
      "title" VARCHAR(150) NOT NULL,
      "message" VARCHAR(500) NOT NULL,
      "link" VARCHAR(200),
      "isRead" BOOLEAN NOT NULL DEFAULT false,
      "dedupeKey" VARCHAR(150),
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_notifications_user_read" ON "notifications" ("userId","isRead")`);
    await q.query(`CREATE UNIQUE INDEX "UQ_notifications_user_dedupe" ON "notifications" ("userId","dedupeKey")`);

    await q.query(`CREATE TABLE "audit_logs" (
      "id" SERIAL PRIMARY KEY,
      "companyId" INT REFERENCES "companies"("id") ON DELETE CASCADE,
      "userId" INT REFERENCES "users"("id") ON DELETE SET NULL,
      "action" VARCHAR(40) NOT NULL,
      "entity" VARCHAR(60) NOT NULL,
      "entityId" VARCHAR(40),
      "oldValues" JSONB,
      "newValues" JSONB,
      "ipAddress" VARCHAR(64),
      ${ts})`);
    await q.query(`CREATE INDEX "IDX_audit_company" ON "audit_logs" ("companyId")`);
    await q.query(`CREATE INDEX "IDX_audit_entity" ON "audit_logs" ("entity","entityId")`);
    await q.query(`CREATE INDEX "IDX_audit_created" ON "audit_logs" ("createdAt")`);
  }

  public async down(q: QueryRunner): Promise<void> {
    const tables = [
      'audit_logs', 'notifications', 'maintenance', 'fuel_logs', 'expenses', 'suppliers', 'deliveries',
      'accident_records', 'trips', 'drivers', 'vehicles', 'vehicle_types', 'users', 'roles', 'companies',
    ];
    for (const t of tables) await q.query(`DROP TABLE IF EXISTS "${t}" CASCADE`);
    const enums = [
      'notifications_type_enum', 'maintenance_priority_enum', 'maintenance_status_enum', 'maintenance_type_enum',
      'suppliers_type_enum', 'expenses_status_enum', 'expenses_type_enum', 'deliveries_status_enum',
      'trips_status_enum', 'accident_records_severity_enum', 'drivers_status_enum', 'vehicles_status_enum', 'roles_name_enum',
    ];
    for (const e of enums) await q.query(`DROP TYPE IF EXISTS "${e}"`);
  }
}
