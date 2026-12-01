import type { Module, Role } from './permissions';

/**
 * What each role does in FleetFlow (shown on the Role guide pages).
 * Each duty links to the page where the work is done.
 */
export interface Duty {
  title: string;
  items: string[];
  link: string;
  module: Module;
}

export interface RoleGuide {
  role: Role;
  title: string;
  letter: string;
  color: string;
  summary: string;
  /** Team member who logs in with this role. */
  member: string;
  email: string;
  duties: Duty[];
  cannot: string[];
}

/** Every login's password is the part before @ plus 123 (fahad@fleetflow.pk → fahad123). */
export const passwordFor = (email: string) => `${email.split('@')[0]}123`;

export const ROLE_GUIDES: RoleGuide[] = [
  {
    role: 'super_admin',
    title: 'Super Admin',
    letter: 'S',
    color: '#DDF0E8',
    summary: 'Owns the whole system: companies, user accounts, roles and the audit log. Can also open every other module.',
    member: 'Fahad',
    email: 'fahad@fleetflow.pk',
    duties: [
      { title: 'Manage users and roles', module: 'users', link: '/users', items: ['Create accounts for staff and drivers', 'Give each person one role', 'Disable or re-enable accounts', 'Reset passwords', 'Check the permission matrix'] },
      { title: 'Manage companies', module: 'companies', link: '/companies', items: ['Add a transport company with its code', 'Activate or deactivate a company', 'See how many users each company has'] },
      { title: 'Watch the audit log', module: 'auditLogs', link: '/audit-logs', items: ['See who created, changed or deleted what', 'Filter by record type, action or user', 'Check old and new values of every change'] },
      { title: 'Run system jobs', module: 'notifications', link: '/notifications', items: ['Run the daily alert job on demand', 'Licence, insurance, registration and service alerts'] },
      { title: 'Full access to operations', module: 'trips', link: '/trips', items: ['Trips, vehicles, drivers, expenses, fuel, maintenance', 'Approve expenses and see all reports'] },
    ],
    cannot: ['Delete or disable their own account', 'Delete their own company'],
  },
  {
    role: 'fleet_manager',
    title: 'Fleet Manager',
    letter: 'F',
    color: '#FFE3A8',
    summary: 'Runs the fleet: keeps vehicle and driver records up to date and creates delivery orders.',
    member: 'Khalil',
    email: 'khalil@fleetflow.pk',
    duties: [
      { title: 'Vehicles', module: 'vehicles', link: '/vehicles', items: ['Add and edit trucks (registration, type, documents)', 'Set insurance and registration expiry', 'Set the service interval (km and days)', 'Put a vehicle in maintenance'] },
      { title: 'Drivers', module: 'drivers', link: '/drivers', items: ['Add drivers and create their login', 'Track licence expiry', 'Give each driver a regular vehicle', 'See driver performance and accidents'] },
      { title: 'Vehicle types', module: 'vehicleTypes', link: '/vehicle-types', items: ['Create types like Shehzore, Mazda, 10-Wheeler', 'Set the load capacity of each type'] },
      { title: 'Delivery orders', module: 'trips', link: '/trips?new=1', items: ['Create orders: customer, cargo, weight, route, freight charge', 'Assign or cancel trips when needed'] },
      { title: 'Fuel and reports', module: 'reports', link: '/reports', items: ['Add fuel logs', 'Read revenue, utilization and driver reports', 'Export CSV'] },
    ],
    cannot: ['Manage user accounts or companies', 'Approve expenses', 'See the audit log'],
  },
  {
    role: 'dispatcher',
    title: 'Dispatcher',
    letter: 'D',
    color: '#CFE3F5',
    summary: 'Turns orders into trips: picks a free truck and a licensed driver, then follows the trip until delivery.',
    member: 'Adeel',
    email: 'adeel@fleetflow.pk',
    duties: [
      { title: 'Assign trips', module: 'trips', link: '/trips?status=pending', items: ['Open a pending order', 'Use smart suggestions (free truck + valid licence)', 'Assign vehicle and driver', 'Reassign if plans change'] },
      { title: 'Track trips', module: 'trips', link: '/trips?status=in_transit', items: ['Follow status: assigned, in transit, delayed, delivered', 'Update location and status for the driver', 'Cancel a trip with a reason'] },
      { title: 'Deliveries', module: 'deliveries', link: '/deliveries', items: ['Add extra drop-off points', 'Record who received the goods'] },
      { title: 'Accidents', module: 'accidents', link: '/accidents', items: ['Record an accident on a trip'] },
    ],
    cannot: ['Edit vehicle or driver records', 'Approve expenses', 'See financial reports'],
  },
  {
    role: 'driver',
    title: 'Driver',
    letter: 'D',
    color: '#FAD5CC',
    summary: 'Does the trip from a phone: starts it, updates the location, delivers and submits expenses.',
    member: 'Muhib',
    email: 'muhib@fleetflow.pk',
    duties: [
      { title: 'My trips', module: 'trips', link: '/trips', items: ['See only the trips assigned to me', 'Start trip', 'Update current location', 'Report a delay with a reason', 'Mark delivered with the receiver’s name'] },
      { title: 'My expenses', module: 'expenses', link: '/expenses', items: ['Submit toll, fuel, allowance or repair costs', 'Edit while pending', 'See if they were approved or rejected'] },
      { title: 'Repair requests', module: 'maintenance', link: '/maintenance', items: ['Report a problem with my truck'] },
      { title: 'My deliveries', module: 'deliveries', link: '/deliveries', items: ['Record proof of delivery'] },
    ],
    cannot: ['See other drivers’ trips or expenses', 'Assign or cancel trips', 'See vehicles, reports or other admin pages'],
  },
  {
    role: 'maintenance_staff',
    title: 'Maintenance Staff',
    letter: 'M',
    color: '#E4DBF5',
    summary: 'Keeps trucks safe: handles repair requests and services, and returns vehicles to the road.',
    member: 'Zain',
    email: 'zain@fleetflow.pk',
    duties: [
      { title: 'Repair requests and jobs', module: 'maintenance', link: '/maintenance', items: ['Pick up requests from drivers and managers', 'Schedule a job with a date', 'Start the job (vehicle is blocked from dispatch)', 'Complete with the final cost and odometer'] },
      { title: 'Service schedule', module: 'maintenance', link: '/maintenance', items: ['Watch next-service reminders (km and date)', 'Oil changes, tyres, inspections'] },
      { title: 'Vehicles and workshops', module: 'vehicles', link: '/vehicles', items: ['See vehicle history and documents', 'Use suppliers and workshops'] },
    ],
    cannot: ['Create or assign trips', 'See expenses or financial reports', 'Manage drivers or users'],
  },
  {
    role: 'accountant',
    title: 'Accountant',
    letter: 'A',
    color: '#DDF0E8',
    summary: 'Controls the money: approves or rejects expenses, records fuel and reads cost and profit reports.',
    member: 'Ameena',
    email: 'ameena@fleetflow.pk',
    duties: [
      { title: 'Approve expenses', module: 'expenses', link: '/expenses?status=pending', items: ['Approve or reject each expense', 'Approve all pending at once', 'Give a reason when rejecting'] },
      { title: 'Fuel logs', module: 'fuelLogs', link: '/fuel-logs', items: ['Record fill-ups (litres, price, odometer)', 'Watch km per litre per vehicle'] },
      { title: 'Suppliers', module: 'suppliers', link: '/suppliers', items: ['Keep fuel stations and workshops up to date'] },
      { title: 'Reports', module: 'reports', link: '/reports', items: ['Monthly revenue and profit', 'Profit per trip and cost per vehicle', 'Export CSV or print to PDF'] },
    ],
    cannot: ['Assign trips', 'Edit vehicles or drivers', 'Manage users'],
  },
];

export const guideFor = (role: string | undefined) => ROLE_GUIDES.find((g) => g.role === role);
