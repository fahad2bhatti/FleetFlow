/* ------------------------------------------------------------------
   The group members shown on the landing page ("Meet the team").

   To change a member, edit their entry below.
   Photos: put the image in  frontend/public/team/  and set `photo`
   to '/team/<file name>'. A square or portrait photo (about 800 px
   tall) works best. Without a photo the card shows the initials.
------------------------------------------------------------------ */
export interface Member {
  name: string;
  role: string;
  /** One line shown over the photo. */
  quote: string;
  /** Short heading for the text card. */
  headline: string;
  /** What this member built (shown on the card and in the pop-up). */
  built: string[];
  /** Main files, so an examiner can be pointed straight to the code. */
  files: string[];
  photo?: string;
  /** Background tint behind the photo. */
  tint: string;
}

export const TEAM: Member[] = [
  {
    name: 'Fahad',
    role: 'Admin and team lead',
    quote: 'One clean architecture, split into modules so everyone could build their part.',
    headline: 'Architecture, database and deployment',
    built: ['Project setup and Clean Architecture', 'Database schema and migrations', 'Splitting work across the team', 'Joining all modules together', 'Live deployment on Neon and Vercel'],
    files: ['backend/src/app.ts', 'backend/src/infra/database/', 'backend/api/index.ts', 'README.md'],
    photo: '/team/fahad.jpg',
    tint: '#CDEBDC',
  },
  {
    name: 'Muhib',
    role: 'Backend core',
    quote: 'Every request passes login, role and validation checks before it reaches the data.',
    headline: 'Login, roles and the audit log',
    built: ['JWT login and register', 'Role permission matrix', 'Users and companies', 'Audit log', 'Automated tests'],
    files: ['backend/src/infra/middleware/', 'backend/src/domain/permissions.ts', 'backend/src/application/services/auth.service.ts', 'backend/tests/'],
    tint: '#FBE3CF',
  },
  {
    name: 'Khalil',
    role: 'Fleet module',
    quote: 'Each truck and driver has one record with its status, papers and history.',
    headline: 'Vehicles, drivers and accidents',
    built: ['Vehicles and vehicle types', 'Drivers and licences', 'Accident records', 'Service-due rules'],
    files: ['backend/src/application/services/fleet.service.ts', 'backend/src/domain/vehicleRules.ts', 'frontend/src/pages/Vehicles.tsx', 'frontend/src/pages/Drivers.tsx'],
    photo: '/team/khalil.jpg',
    tint: '#DDF0E8',
  },
  {
    name: 'Adeel',
    role: 'Dispatch module',
    quote: 'A trip can only move pending → assigned → in transit → delivered.',
    headline: 'Trips, smart assignment and deliveries',
    built: ['Trip status rules', 'Smart vehicle and driver ranking', 'Deliveries', 'Trip detail page and map'],
    files: ['backend/src/application/services/trip.service.ts', 'backend/src/application/services/assignment.service.ts', 'backend/src/domain/tripRules.ts', 'frontend/src/pages/TripDetail.tsx'],
    photo: '/team/adeel.jpg',
    tint: '#D7E7F5',
  },
  {
    name: 'Zain',
    role: 'Money and workshop',
    quote: 'Only approved expenses count toward a trip’s profit.',
    headline: 'Expenses, fuel and maintenance',
    built: ['Expense approval', 'Fuel logs and km/l', 'Suppliers', 'Maintenance jobs', 'Daily expiry alerts'],
    files: ['backend/src/application/services/operations.service.ts', 'backend/src/infra/jobs/alerts.job.ts', 'frontend/src/pages/Expenses.tsx', 'frontend/src/pages/Maintenance.tsx'],
    photo: '/team/zain.jpg',
    tint: '#FFF0C2',
  },
  {
    name: 'Ameena',
    role: 'Frontend and reports',
    quote: 'One reusable table page powers almost every list in the app.',
    headline: 'App shell, dashboard and reports',
    built: ['Landing page and animations', 'Dashboard per role', 'Reports and CSV export', 'Diagrams and docs'],
    files: ['frontend/src/pages/Landing.tsx', 'frontend/src/components/ResourcePage.tsx', 'frontend/src/pages/Dashboard.tsx', 'docs/'],
    photo: '/team/ameena.jpg',
    tint: '#E8C4BA',
  },
];

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export const firstName = (name: string) => name.split(/\s+/)[0];
