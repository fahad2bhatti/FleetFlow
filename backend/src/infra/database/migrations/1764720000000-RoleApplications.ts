import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Applicant flow:
 *  - new role "applicant" (self-registered accounts start here instead of "driver")
 *  - new notification type "role_application"
 *  - table role_applications (requests that the Super Admin approves or rejects)
 * The applicant role row itself is created by the app (register) or by the seed,
 * because a new enum value cannot be used in the same transaction that adds it.
 */
export class RoleApplications1764720000000 implements MigrationInterface {
  name = 'RoleApplications1764720000000';

  public async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TYPE "roles_name_enum" ADD VALUE IF NOT EXISTS 'applicant'`);
    await q.query(`ALTER TYPE "notifications_type_enum" ADD VALUE IF NOT EXISTS 'role_application'`);
    await q.query(`CREATE TYPE "role_applications_status_enum" AS ENUM ('pending','approved','rejected')`);
    await q.query(`
      CREATE TABLE "role_applications" (
        "id" SERIAL PRIMARY KEY,
        "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "companyId" INTEGER NOT NULL,
        "userId" INTEGER NOT NULL,
        "requestedRole" VARCHAR(30) NOT NULL,
        "phone" VARCHAR(30),
        "cnic" VARCHAR(20),
        "licenseNumber" VARCHAR(40),
        "licenseExpiry" DATE,
        "message" VARCHAR(1000),
        "status" "role_applications_status_enum" NOT NULL DEFAULT 'pending',
        "decidedById" INTEGER,
        "grantedRole" VARCHAR(30),
        "decisionNote" VARCHAR(500),
        "decidedAt" TIMESTAMPTZ,
        CONSTRAINT "FK_role_applications_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "IDX_role_applications_company_status" ON "role_applications" ("companyId","status")`);
    await q.query(`CREATE INDEX "IDX_role_applications_user" ON "role_applications" ("userId")`);
  }

  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS "role_applications"`);
    await q.query(`DROP TYPE IF EXISTS "role_applications_status_enum"`);
    // Postgres cannot remove a value from an enum, so 'applicant' and 'role_application' stay (harmless).
  }
}
