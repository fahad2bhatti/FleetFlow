/**
 * Login accounts for our own group members.
 *
 * The six role logins of the app ARE our group members: each teammate has
 * their own email, password (name + 123) and one of the six roles.
 * `npm run seed` creates them. To change a name, email or role later
 * without wiping data, edit the list and run:  npm run team:users
 * (upsertTeamAccounts only adds or updates these six users; it deletes nothing).
 * Keep exactly one member per role – the demo data uses one of each.
 */
import type { Exec } from './seedData';

export type RoleName = 'super_admin' | 'fleet_manager' | 'dispatcher' | 'driver' | 'maintenance_staff' | 'accountant';

export interface TeamAccount {
  name: string;
  email: string;
  password: string;
  role: RoleName;
  phone: string;
}

export const TEAM_ACCOUNTS: TeamAccount[] = [
  { name: 'Fahad', email: 'fahad@fleetflow.pk', password: 'fahad123', role: 'super_admin', phone: '0300-7000001' },
  { name: 'Khalil', email: 'khalil@fleetflow.pk', password: 'khalil123', role: 'fleet_manager', phone: '0300-7000002' },
  { name: 'Adeel', email: 'adeel@fleetflow.pk', password: 'adeel123', role: 'dispatcher', phone: '0300-7000003' },
  { name: 'Zain', email: 'zain@fleetflow.pk', password: 'zain123', role: 'maintenance_staff', phone: '0300-7000004' },
  { name: 'Ameena', email: 'ameena@fleetflow.pk', password: 'ameena123', role: 'accountant', phone: '0300-7000005' },
  { name: 'Muhib', email: 'muhib@fleetflow.pk', password: 'muhib123', role: 'driver', phone: '0300-7000006' },
];

export const ROLE_LABEL: Record<RoleName, string> = {
  super_admin: 'Super Admin',
  fleet_manager: 'Fleet Manager',
  dispatcher: 'Dispatcher',
  driver: 'Driver',
  maintenance_staff: 'Maintenance Staff',
  accountant: 'Accountant',
};

type Row = Record<string, unknown>;
const rows = (r: unknown) => (Array.isArray(r) ? (r as Row[]) : []);

export async function upsertTeamAccounts(exec: Exec, hash: (p: string) => Promise<string>, companyCode: string) {
  const company = rows(await exec(`SELECT "id" FROM "companies" WHERE "code" = $1`, [companyCode]))[0];
  if (!company) throw new Error(`Company "${companyCode}" not found. Run the seed first (npm run seed).`);
  const companyId = Number(company.id);

  const roleIds: Record<string, number> = {};
  rows(await exec(`SELECT "id", "name" FROM "roles"`)).forEach((r) => {
    roleIds[String(r.name)] = Number(r.id);
  });

  const done: { name: string; email: string; password: string; role: string }[] = [];
  for (const [i, a] of TEAM_ACCOUNTS.entries()) {
    const roleId = roleIds[a.role];
    if (!roleId) throw new Error(`Role "${a.role}" not found in the roles table.`);
    const passwordHash = await hash(a.password);

    const user = rows(
      await exec(
        `INSERT INTO "users" ("companyId","roleId","name","email","passwordHash","phone","isActive")
         VALUES ($1,$2,$3,$4,$5,$6,true)
         ON CONFLICT ("email") DO UPDATE SET
           "companyId" = EXCLUDED."companyId", "roleId" = EXCLUDED."roleId", "name" = EXCLUDED."name",
           "passwordHash" = EXCLUDED."passwordHash", "phone" = EXCLUDED."phone", "isActive" = true, "updatedAt" = now()
         RETURNING "id"`,
        [companyId, roleId, a.name, a.email.toLowerCase(), passwordHash, a.phone],
      ),
    )[0];
    const userId = Number(user.id);

    // A driver login needs a driver profile, otherwise it has no trips to show.
    if (a.role === 'driver') {
      const has = rows(await exec(`SELECT "id" FROM "drivers" WHERE "userId" = $1`, [userId]))[0];
      if (!has) {
        const expiry = new Date(Date.now() + 2 * 365 * 86_400_000).toISOString().slice(0, 10);
        await exec(
          `INSERT INTO "drivers" ("companyId","userId","fullName","phone","licenseNumber","licenseExpiry","address","status","joinedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,'available',CURRENT_DATE)
           ON CONFLICT ("companyId","licenseNumber") DO NOTHING`,
          [companyId, userId, a.name, a.phone, `FSD-TEAM-${String(i + 1).padStart(3, '0')}`, expiry, 'Faisalabad'],
        );
      }
    }
    done.push({ name: a.name, email: a.email, password: a.password, role: ROLE_LABEL[a.role] });
  }
  return done;
}
