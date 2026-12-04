/**
 * Demo data for FleetFlow (a transport company in Faisalabad).
 * Plain parameterised SQL so the seed is fast and easy to read.
 * The tables are emptied first, so ids start at 1 and are predictable.
 */
import { TEAM_ACCOUNTS, type RoleName } from './teamAccounts';

export type Exec = (sql: string, params?: unknown[]) => Promise<unknown>;

const DAY = 86_400_000;
const now = new Date();
/** A time n days ago (negative = in the future) at the given hour (Pakistan time). */
function at(daysAgo: number, hour = 9, minute = 0): Date {
  const d = new Date(now.getTime() - daysAgo * DAY);
  d.setUTCHours(hour - 5, minute, 0, 0); // PKT = UTC+5
  return d;
}
const day = (daysAgo: number) => at(daysAgo, 12).toISOString().slice(0, 10);
const plusHours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000);

async function insert(exec: Exec, table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const params: unknown[] = [];
  const values = rows.map((r) => `(${cols.map((c) => { params.push(r[c] ?? null); return `$${params.length}`; }).join(',')})`);
  await exec(`INSERT INTO "${table}" (${cols.map((c) => `"${c}"`).join(',')}) VALUES ${values.join(',')}`, params);
}

const CITY: Record<string, [number, number, number]> = {
  // name: [lat, lng, km from Faisalabad]
  Faisalabad: [31.4504, 73.135, 0],
  Lahore: [31.5204, 74.3587, 185],
  Karachi: [24.8607, 67.0011, 1150],
  Islamabad: [33.6844, 73.0479, 330],
  Multan: [30.1575, 71.5249, 240],
  Sialkot: [32.4945, 74.5229, 220],
  Gujranwala: [32.1877, 74.1945, 145],
  Sargodha: [32.0836, 72.6711, 95],
  Peshawar: [34.0151, 71.5249, 480],
  Hyderabad: [25.396, 68.3578, 990],
  Sahiwal: [30.6682, 73.1114, 110],
};

/** Every seeded login uses: the part of the email before @ + "123" (fahad@… → fahad123). */
export const passwordFor = (email: string) => `${email.split('@')[0].toLowerCase()}123`;

/** Team member who holds a role (the six role logins are our group members). */
function member(role: RoleName) {
  const m = TEAM_ACCOUNTS.find((a) => a.role === role);
  if (!m) throw new Error(`No team member has the role ${role} (see teamAccounts.ts)`);
  return m;
}

export async function runSeed(exec: Exec, hash: (p: string) => Promise<string>) {
  await exec(`TRUNCATE "audit_logs","notifications","maintenance","fuel_logs","expenses","suppliers","deliveries","accident_records","trips","drivers","vehicles","vehicle_types","users","roles","companies" RESTART IDENTITY CASCADE`);

  // ---------------- company + roles ----------------
  await insert(exec, 'companies', [
    { name: 'Chenab Freight Lines', code: 'FSD-LOGISTICS', address: 'Plot 14, Sargodha Road Industrial Area', phone: '041-8765432', city: 'Faisalabad' },
    { name: 'Demo Cargo (second company)', code: 'DEMO-CARGO', address: 'Jhang Road', phone: '041-1112223', city: 'Faisalabad' },
  ]);
  const C = 1;

  const roles = [
    ['super_admin', 'Full control: companies, users, settings, audit logs'],
    ['fleet_manager', 'Vehicles, drivers, orders and fleet operations'],
    ['dispatcher', 'Assigns vehicles and drivers, updates trip status'],
    ['driver', 'Own trips, status updates and expenses'],
    ['maintenance_staff', 'Service schedules, repair requests, maintenance records'],
    ['accountant', 'Fuel logs, expenses, financial reports'],
    ['applicant', 'New account waiting for an admin to approve a role'],
  ];
  await insert(exec, 'roles', roles.map(([name, description]) => ({ name, description })));
  const R = { super_admin: 1, fleet_manager: 2, dispatcher: 3, driver: 4, maintenance_staff: 5, accountant: 6 };

  // ---------------- users: our six team members (one per role) + the company's other drivers ----------------
  const team = (role: RoleName, roleId: number) => {
    const m = member(role);
    return { name: m.name, email: m.email, roleId, phone: m.phone };
  };
  const users = [
    team('super_admin', R.super_admin),
    team('fleet_manager', R.fleet_manager),
    team('dispatcher', R.dispatcher),
    team('driver', R.driver),
    team('maintenance_staff', R.maintenance_staff),
    team('accountant', R.accountant),
    { name: 'Asif Ali', email: 'asif@fleetflow.pk', roleId: R.driver, phone: '0301-2000002' },
    { name: 'Naveed Akhtar', email: 'naveed@fleetflow.pk', roleId: R.driver, phone: '0301-2000003' },
    { name: 'Kamran Shah', email: 'kamran@fleetflow.pk', roleId: R.driver, phone: '0301-2000004' },
    { name: 'Shahid Iqbal', email: 'shahid@fleetflow.pk', roleId: R.driver, phone: '0301-2000005' },
    { name: 'Zahid Mehmood', email: 'zahid@fleetflow.pk', roleId: R.driver, phone: '0301-2000006' },
  ];
  const hashed = await Promise.all([...users.map((u) => u.email), 'other@democargo.pk'].map((e) => hash(passwordFor(e))));
  await insert(exec, 'users', [
    ...users.map((u, i) => ({ companyId: C, ...u, passwordHash: hashed[i], lastLoginAt: i < 6 ? at(1, 10) : null })),
    // A user of the second company, to show company scoping
    { companyId: 2, name: 'Other Company Manager', email: 'other@democargo.pk', roleId: R.fleet_manager, phone: null, passwordHash: hashed[users.length], lastLoginAt: null },
  ]);
  const U = { admin: 1, manager: 2, dispatcher: 3, imran: 4, maint: 5, accountant: 6, asif: 7, naveed: 8, kamran: 9, shahid: 10, zahid: 11 };

  // ---------------- vehicle types (the "Category" entity) ----------------
  await insert(exec, 'vehicle_types', [
    { companyId: C, name: 'Shehzore (Pickup)', description: 'Light pickup for city drops', capacityKg: 2500 },
    { companyId: C, name: 'Mazda (Medium Truck)', description: 'T3500 / NPR class medium truck', capacityKg: 6000 },
    { companyId: C, name: '10-Wheeler', description: 'Heavy rigid truck for inter-city loads', capacityKg: 16000 },
    { companyId: C, name: '22-Wheeler Trailer', description: 'Long-haul container trailer', capacityKg: 40000 },
    { companyId: 2, name: '10-Wheeler', description: 'Other company type', capacityKg: 16000 },
  ]);
  const VT = { shehzore: 1, mazda: 2, ten: 3, trailer: 4 };

  // ---------------- vehicles (10) ----------------
  // [reg, brand, model, year, type, status, odometer, lastServiceOdo, lastServiceDaysAgo, insuranceDaysLeft, regDaysLeft, kmPerLitre]
  type V = [string, string, string, number, number, string, number, number, number, number, number, number];
  const vehicles: V[] = [
    ['FSD-4521', 'Hino', '500 FM2P', 2021, VT.ten, 'available', 84_250, 80_000, 60, 210, 300, 3.6],
    ['FSD-8812', 'Isuzu', 'Forward FVR', 2018, VT.ten, 'maintenance', 192_400, 181_000, 150, 120, 200, 3.2],
    ['FSD-7310', 'Mazda', 'T3500', 2019, VT.mazda, 'available', 129_500, 120_100, 90, 95, 150, 6.2],
    ['LEA-2290', 'Volvo', 'FH 460', 2020, VT.trailer, 'available', 241_300, 235_000, 176, 160, 260, 2.6],
    ['FSD-3390', 'Hino', '700 Series', 2022, VT.trailer, 'on_trip', 155_800, 150_000, 40, 330, 340, 2.8],
    ['LES-7781', 'Isuzu', 'NPR 75', 2020, VT.mazda, 'on_trip', 98_600, 95_000, 45, 75, 180, 6.5],
    ['FSD-6120', 'Hyundai', 'Shehzore H-100', 2021, VT.shehzore, 'on_trip', 63_900, 60_000, 30, 140, 220, 9.5],
    ['FSD-2210', 'Nissan Diesel', 'Quon CK', 2017, VT.ten, 'available', 210_700, 205_000, 70, 45, 90, 3.3],
    ['FSD-5544', 'Hyundai', 'Shehzore H-100', 2023, VT.shehzore, 'available', 28_400, 20_000, 100, 18, 300, 9.8],
    ['LEB-9031', 'FAW', 'Tiger V', 2019, VT.mazda, 'available', 117_200, 110_000, 120, 200, -6, 6.0],
  ];
  await insert(exec, 'vehicles', vehicles.map(([reg, brand, model, year, type, status, odo, lastOdo, lastDays, ins, regd]) => ({
    companyId: C, registrationNumber: reg, brand, model, year, vehicleTypeId: type, status,
    purchaseDate: `${year}-03-15`, insuranceExpiry: day(-ins), registrationExpiry: day(-regd), odometerKm: odo,
    serviceIntervalKm: 10_000, serviceIntervalDays: 180, lastServiceDate: day(lastDays), lastServiceOdometerKm: lastOdo,
  })));
  await insert(exec, 'vehicles', [{ companyId: 2, registrationNumber: 'KHI-1001', brand: 'Hino', model: '500', year: 2020, vehicleTypeId: 5, status: 'available', odometerKm: 50000, lastServiceOdometerKm: 45000 }]);
  const VH = { fsd4521: 1, fsd8812: 2, fsd7310: 3, lea2290: 4, fsd3390: 5, les7781: 6, fsd6120: 7, fsd2210: 8, fsd5544: 9, leb9031: 10 };

  // ---------------- drivers (6) ----------------
  await insert(exec, 'drivers', [
    { userId: U.imran, fullName: member('driver').name, phone: member('driver').phone, cnic: '33100-1234567-1', licenseNumber: 'FSD-HTV-552211', licenseExpiry: day(-700), status: 'available', assignedVehicleId: VH.fsd4521, address: 'Ghulam Muhammad Abad, Faisalabad', joinedAt: '2021-04-01' },
    { userId: U.asif, fullName: 'Asif Ali', phone: '0301-2000002', cnic: '33100-2345678-3', licenseNumber: 'FSD-HTV-661022', licenseExpiry: day(-420), status: 'on_trip', assignedVehicleId: VH.fsd3390, address: 'Samanabad, Faisalabad', joinedAt: '2020-09-12' },
    { userId: U.naveed, fullName: 'Naveed Akhtar', phone: '0301-2000003', cnic: '33100-3456789-5', licenseNumber: 'LHR-LTV-774433', licenseExpiry: day(-20), status: 'on_trip', assignedVehicleId: VH.les7781, address: 'Madina Town, Faisalabad', joinedAt: '2022-01-20' },
    { userId: U.kamran, fullName: 'Kamran Shah', phone: '0301-2000004', cnic: '33100-4567890-7', licenseNumber: 'FSD-LTV-118844', licenseExpiry: day(-300), status: 'on_trip', assignedVehicleId: VH.fsd6120, address: 'Jinnah Colony, Faisalabad', joinedAt: '2023-02-11' },
    { userId: U.shahid, fullName: 'Shahid Iqbal', phone: '0301-2000005', cnic: '33100-5678901-9', licenseNumber: 'FSD-HTV-229955', licenseExpiry: day(-540), status: 'available', assignedVehicleId: VH.fsd2210, address: 'Peoples Colony, Faisalabad', joinedAt: '2019-06-05' },
    { userId: U.zahid, fullName: 'Zahid Mehmood', phone: '0301-2000006', cnic: '33100-6789012-1', licenseNumber: 'FSD-HTV-330066', licenseExpiry: `${now.getFullYear()}-10-12` < day(0) ? `${now.getFullYear()}-10-12` : day(50), status: 'available', assignedVehicleId: null, address: 'Gulberg, Faisalabad', joinedAt: '2018-11-15' },
  ].map((d) => ({ companyId: C, ...d })));
  const DR = { imran: 1, asif: 2, naveed: 3, kamran: 4, shahid: 5, zahid: 6 };

  // ---------------- suppliers ----------------
  await insert(exec, 'suppliers', [
    { name: 'PSO Sargodha Road', type: 'fuel', phone: '041-8711001', address: 'Sargodha Road, Faisalabad', email: null },
    { name: 'Shell Canal Road', type: 'fuel', phone: '041-8711002', address: 'Canal Road, Faisalabad', email: null },
    { name: 'Total Parco Jhang Road', type: 'fuel', phone: '041-8711003', address: 'Jhang Road, Faisalabad', email: null },
    { name: 'Al-Madina Truck Workshop', type: 'service', phone: '0321-6600110', address: 'Truck Adda, Sheikhupura Road', email: 'almadina@example.pk' },
    { name: 'Butt Tyres & Parts', type: 'parts', phone: '0322-7700221', address: 'Rail Bazar, Faisalabad', email: null },
    { name: 'Faisal Diesel Lab', type: 'service', phone: '0333-8800332', address: 'Millat Road, Faisalabad', email: null },
  ].map((s) => ({ companyId: C, ...s })));
  const SUP = { pso: 1, shell: 2, parco: 3, workshop: 4, tyres: 5, diesel: 6 };

  // ---------------- trips (20: 13 delivered, 2 in transit, 1 delayed, 1 assigned, 2 pending, 1 cancelled) ----------------
  // [no, status, to, daysAgo(departure), vehicle, driver, cargo, kg, lateHours, customer]
  type T = [number, string, string, number, number | null, number | null, string, number, number, string];
  const trips: T[] = [
    [1031, 'delivered', 'Lahore', 150, VH.fsd4521, DR.imran, 'Cotton yarn cones', 9000, 0, 'Nishat Mills, Lahore'],
    [1032, 'delivered', 'Karachi', 140, VH.fsd3390, DR.asif, 'Textile bales (export)', 28000, 6, 'Port Qasim Container Yard'],
    [1033, 'delivered', 'Islamabad', 128, VH.fsd2210, DR.shahid, 'Home textile cartons', 12000, 0, 'Metro Cash & Carry, Islamabad'],
    [1034, 'delivered', 'Multan', 117, VH.fsd7310, DR.naveed, 'Fertilizer bags', 5500, 0, 'Fatima Agri Store, Multan'],
    [1035, 'delivered', 'Sialkot', 105, VH.fsd8812, DR.zahid, 'Sports goods raw material', 11000, 3, 'Forward Sports, Sialkot'],
    [1036, 'delivered', 'Gujranwala', 96, VH.fsd6120, DR.kamran, 'Electric motors', 2000, 0, 'Pak Fan Industries, Gujranwala'],
    [1037, 'delivered', 'Karachi', 84, VH.lea2290, DR.asif, 'Denim rolls', 34000, 0, 'Artistic Milliners, Karachi'],
    [1038, 'delivered', 'Lahore', 70, VH.fsd4521, DR.imran, 'Bedsheet cartons', 10000, 0, 'Al-Karam Outlet, Lahore'],
    [1039, 'delivered', 'Peshawar', 58, VH.fsd2210, DR.shahid, 'Cooking oil tins', 14000, 5, 'Habib Oil Distributors, Peshawar'],
    [1040, 'delivered', 'Sargodha', 44, VH.les7781, DR.naveed, 'Kinnow crates (return load)', 5000, 0, 'Sargodha Fruit Market'],
    [1041, 'delivered', 'Hyderabad', 30, VH.lea2290, DR.asif, 'Yarn pallets', 30000, 0, 'Kohinoor Textile, Hyderabad'],
    [1042, 'delivered', 'Sahiwal', 18, VH.fsd5544, DR.kamran, 'Dairy equipment', 1800, 0, 'Sahiwal Dairy Farm'],
    [1043, 'cancelled', 'Islamabad', 12, null, null, 'Furniture boxes', 4000, 0, 'Interwood, Islamabad'],
    [1044, 'delivered', 'Lahore', 4, VH.fsd4521, DR.imran, 'Towel cartons', 8500, 0, 'Sapphire Retail, Lahore'],
    [1045, 'delayed', 'Multan', 1, VH.fsd6120, DR.kamran, 'Pesticide drums', 2200, 0, 'Kissan Agro, Multan'],
    [1046, 'in_transit', 'Lahore', 0, VH.les7781, DR.naveed, 'Knitwear cartons', 5200, 0, 'Interloop Outlet, Lahore'],
    [1047, 'in_transit', 'Karachi', 1, VH.fsd3390, DR.asif, 'Export container (garments)', 26000, 0, 'Karachi Port Trust, East Wharf'],
    [1048, 'assigned', 'Gujranwala', -1, VH.fsd2210, DR.shahid, 'Ceramic tiles', 12000, 0, 'Master Tiles, Gujranwala'],
    [1049, 'pending', 'Lahore', -1, null, null, 'Textile bales', 8000, 0, 'Crescent Textile, Lahore'],
    [1050, 'pending', 'Islamabad', -2, null, null, 'Printed fabric rolls', 6000, 0, 'Gul Ahmed Store, Islamabad'],
  ];

  const tripRows = trips.map(([no, status, to, daysAgo, vehicleId, driverId, cargo, kg, lateHours]) => {
    const [lat, lng, km] = CITY[to];
    const scheduledAt = at(daysAgo, 7, 30);
    const travelHours = Math.max(3, Math.round(km / 50));
    const expectedDeliveryAt = plusHours(scheduledAt, travelHours + 2);
    const started = ['delivered', 'in_transit', 'delayed'].includes(status);
    const startedAt = started ? plusHours(scheduledAt, 0.25) : null;
    const deliveredAt = status === 'delivered' ? plusHours(expectedDeliveryAt, lateHours ? lateHours : -1) : null;
    const location =
      status === 'in_transit' && to === 'Lahore' ? 'Sheikhupura bypass' :
      status === 'in_transit' ? 'Near Rohri, M-5 Motorway' :
      status === 'delayed' ? 'Pir Mahal (road blocked)' :
      status === 'delivered' ? to : null;
    return {
      companyId: C,
      tripNumber: `TR-${no}`,
      status,
      origin: 'Faisalabad',
      destination: to,
      originLat: CITY.Faisalabad[0],
      originLng: CITY.Faisalabad[1],
      destinationLat: lat,
      destinationLng: lng,
      currentLocation: location,
      cargoDescription: cargo,
      cargoWeightKg: kg,
      requiredVehicleTypeId: null,
      vehicleId,
      driverId,
      createdById: U.manager,
      scheduledAt,
      expectedDeliveryAt,
      assignedAt: vehicleId ? plusHours(scheduledAt, -20) : null,
      startedAt,
      deliveredAt,
      cancelledAt: status === 'cancelled' ? plusHours(scheduledAt, -10) : null,
      distanceKm: km,
      revenue: Math.round((km * 330 + 6000) / 500) * 500,
      delayReason: status === 'delayed' ? 'Road blocked near Pir Mahal due to protest' : null,
      cancelReason: status === 'cancelled' ? 'Customer postponed the order' : null,
      createdAt: plusHours(scheduledAt, -24),
      updatedAt: deliveredAt ?? startedAt ?? plusHours(scheduledAt, -20),
    };
  });
  await insert(exec, 'trips', tripRows);
  const tripId = (no: number) => trips.findIndex((t) => t[0] === no) + 1;

  // ---------------- deliveries (one per trip, two for some) ----------------
  const deliveries = trips.map(([no, status, to, , , , cargo, kg, , customer], i) => ({
    companyId: C,
    tripId: i + 1,
    customerName: customer.split(',')[0],
    customerPhone: `042-35${String(700000 + no).slice(-6)}`,
    address: customer.includes(',') ? customer : `${customer}, ${to}`,
    cargoDescription: cargo,
    weightKg: kg,
    status: status === 'delivered' ? 'delivered' : status === 'cancelled' ? 'failed' : 'pending',
    receivedBy: status === 'delivered' ? ['M. Akram (store keeper)', 'Bilal (warehouse)', 'Gate office', 'Saleem Ahmed'][i % 4] : null,
    deliveredAt: tripRows[i].deliveredAt,
    proofNotes: status === 'delivered' ? 'Signed delivery challan received' : null,
  }));
  deliveries.push({ ...deliveries[tripId(1038) - 1], customerName: 'Khaadi Warehouse', address: 'Kot Lakhpat, Lahore', weightKg: 3000, customerPhone: '042-35111222' });
  await insert(exec, 'deliveries', deliveries);

  // ---------------- expenses ----------------
  const expenses: Record<string, unknown>[] = [];
  const add = (no: number, type: string, amount: number, status: string, by: number, description: string, daysAfter = 0) => {
    const t = tripRows[tripId(no) - 1];
    expenses.push({
      companyId: C, tripId: tripId(no), vehicleId: t.vehicleId, type, amount, description, receiptNote: `Slip #${1000 + expenses.length}`,
      expenseDate: new Date(t.scheduledAt.getTime() + daysAfter * DAY).toISOString().slice(0, 10), status, submittedById: by,
      reviewedById: status === 'pending' ? null : U.accountant, reviewedAt: status === 'pending' ? null : plusHours(t.scheduledAt, 30),
      rejectionReason: status === 'rejected' ? 'No receipt attached' : null,
    });
  };
  const driverUser: Record<number, number> = { [DR.imran]: U.imran, [DR.asif]: U.asif, [DR.naveed]: U.naveed, [DR.kamran]: U.kamran, [DR.shahid]: U.shahid, [DR.zahid]: U.zahid };
  for (const [no, status, , , , driverId] of trips) {
    if (status !== 'delivered' || !driverId) continue;
    const km = Number(tripRows[tripId(no) - 1].distanceKm);
    const by = driverUser[driverId];
    add(no, 'fuel', Math.round((km / 3.2) * 272 / 50) * 50, 'approved', by, 'Diesel top-up on route');
    add(no, 'toll', Math.max(600, Math.round(km * 9 / 50) * 50), 'approved', by, 'Motorway toll');
    add(no, 'driver_allowance', km > 500 ? 6000 : 2500, 'approved', U.accountant, 'Daily allowance');
  }
  add(1037, 'repair', 14500, 'approved', U.asif, 'Puncture + tube replacement at Sukkur', 1);
  add(1039, 'other', 3000, 'rejected', U.shahid, 'Loading labour');
  add(1044, 'repair', 6200, 'pending', U.imran, 'Tyre repair');
  add(1045, 'toll', 1850, 'pending', U.kamran, 'M-4 toll');
  add(1046, 'fuel', 32400, 'pending', U.naveed, 'Diesel at Shell Kot Abdul Malik');
  add(1047, 'driver_allowance', 6000, 'pending', U.asif, 'Two-day allowance');
  await insert(exec, 'expenses', expenses);

  // ---------------- fuel logs (monthly fills per vehicle, for km/l analytics) ----------------
  const fuel: Record<string, unknown>[] = [];
  vehicles.forEach(([, , , , , , odo, , , , , kmpl], vi) => {
    const fills = 7;
    let o = odo - 1500 * fills - 400;
    for (let f = 0; f < fills; f++) {
      const dist = 1300 + ((vi * 7 + f * 13) % 9) * 60;
      o += dist;
      const litres = Math.round((dist / (kmpl * (0.95 + ((vi + f) % 5) * 0.025))) * 10) / 10;
      const price = 262 + ((f * 3 + vi) % 6) * 4;
      fuel.push({
        companyId: C, vehicleId: vi + 1, tripId: null, supplierId: [SUP.pso, SUP.shell, SUP.parco][(vi + f) % 3],
        litres, pricePerLitre: price, totalCost: Math.round(litres * price * 100) / 100, odometerKm: Math.min(o, odo),
        filledAt: day(165 - f * 25 - (vi % 5)), notes: null, createdById: U.accountant,
      });
    }
  });
  await insert(exec, 'fuel_logs', fuel);

  // ---------------- maintenance ----------------
  await insert(exec, 'maintenance', [
    { vehicleId: VH.fsd8812, type: 'repair', title: 'Engine overhaul (low compression)', description: 'Smoke from exhaust and loss of power on climbs', status: 'in_progress', priority: 'high', requestedById: U.manager, assignedToId: U.maint, supplierId: SUP.workshop, scheduledDate: day(3), completedDate: null, cost: 185000, odometerKm: 192400 },
    { vehicleId: VH.les7781, type: 'repair', title: 'Brake noise on front wheels', description: 'Reported by driver during trip', status: 'requested', priority: 'high', requestedById: U.naveed, assignedToId: null, supplierId: null, scheduledDate: null, completedDate: null, cost: 0, odometerKm: null },
    { vehicleId: VH.lea2290, type: 'service', title: '180-day full service', description: 'Oil, filters, greasing, brake check', status: 'scheduled', priority: 'medium', requestedById: U.maint, assignedToId: U.maint, supplierId: SUP.diesel, scheduledDate: day(-4), completedDate: null, cost: 42000, odometerKm: null },
    { vehicleId: VH.fsd4521, type: 'oil_change', title: 'Engine oil + filter', description: null, status: 'completed', priority: 'medium', requestedById: U.maint, assignedToId: U.maint, supplierId: SUP.diesel, scheduledDate: day(61), completedDate: day(60), cost: 18500, odometerKm: 80000 },
    { vehicleId: VH.fsd3390, type: 'tire_replacement', title: 'Replace 4 rear tyres', description: 'Tread below limit', status: 'completed', priority: 'medium', requestedById: U.manager, assignedToId: U.maint, supplierId: SUP.tyres, scheduledDate: day(41), completedDate: day(40), cost: 248000, odometerKm: 150000 },
    { vehicleId: VH.fsd7310, type: 'service', title: 'Routine service', description: null, status: 'completed', priority: 'low', requestedById: U.maint, assignedToId: U.maint, supplierId: SUP.workshop, scheduledDate: day(91), completedDate: day(90), cost: 26000, odometerKm: 120100 },
    { vehicleId: VH.fsd6120, type: 'oil_change', title: 'Oil change', description: null, status: 'completed', priority: 'low', requestedById: U.maint, assignedToId: U.maint, supplierId: SUP.diesel, scheduledDate: day(30), completedDate: day(30), cost: 7500, odometerKm: 60000 },
    { vehicleId: VH.fsd2210, type: 'repair', title: 'Clutch plate replacement', description: 'Slipping clutch', status: 'completed', priority: 'high', requestedById: U.shahid, assignedToId: U.maint, supplierId: SUP.workshop, scheduledDate: day(72), completedDate: day(70), cost: 64000, odometerKm: 205000 },
    { vehicleId: VH.leb9031, type: 'inspection', title: 'Annual fitness inspection', description: 'Needed before registration renewal', status: 'requested', priority: 'medium', requestedById: U.manager, assignedToId: null, supplierId: null, scheduledDate: null, completedDate: null, cost: 0, odometerKm: null },
  ].map((m) => ({ companyId: C, ...m })));

  // ---------------- accident records ----------------
  await insert(exec, 'accident_records', [
    { driverId: DR.zahid, vehicleId: VH.fsd8812, tripId: tripId(1035), occurredAt: day(104), location: 'Daska bypass', description: 'Side collision with a tractor trolley while overtaking', severity: 'major', damageCost: 95000 },
    { driverId: DR.asif, vehicleId: VH.lea2290, tripId: tripId(1037), occurredAt: day(83), location: 'Sukkur toll plaza', description: 'Rear bumper scratched in queue', severity: 'minor', damageCost: 8000 },
    { driverId: DR.kamran, vehicleId: VH.fsd6120, tripId: null, occurredAt: day(200), location: 'D-Ground, Faisalabad', description: 'Side mirror broken while parking', severity: 'minor', damageCost: 3500 },
  ].map((a) => ({ companyId: C, ...a })));

  // ---------------- audit log (gives every trip a timeline) ----------------
  const audits: Record<string, unknown>[] = [];
  const log = (userId: number, action: string, entity: string, entityId: number, oldValues: object | null, newValues: object | null, when: Date) =>
    audits.push({ companyId: C, userId, action, entity, entityId: String(entityId), oldValues: oldValues ? JSON.stringify(oldValues) : null, newValues: newValues ? JSON.stringify(newValues) : null, ipAddress: '127.0.0.1', createdAt: when, updatedAt: when });
  tripRows.forEach((t, i) => {
    const id = i + 1;
    const driverUid = t.driverId ? driverUser[t.driverId] : U.dispatcher;
    log(U.manager, 'create', 'Trip', id, null, { tripNumber: t.tripNumber, status: 'pending', origin: t.origin, destination: t.destination }, t.createdAt);
    if (t.assignedAt) log(U.dispatcher, 'assign', 'Trip', id, { status: 'pending', vehicleId: null, driverId: null }, { status: 'assigned', vehicleId: t.vehicleId, driverId: t.driverId }, t.assignedAt);
    if (t.startedAt) log(driverUid, 'status_change', 'Trip', id, { status: 'assigned' }, { status: 'in_transit', currentLocation: 'Faisalabad' }, t.startedAt);
    if (t.status === 'delayed') log(driverUid, 'status_change', 'Trip', id, { status: 'in_transit' }, { status: 'delayed', delayReason: t.delayReason }, plusHours(t.startedAt as Date, 3));
    if (t.status === 'in_transit' && t.currentLocation) log(driverUid, 'location', 'Trip', id, { currentLocation: 'Faisalabad' }, { currentLocation: t.currentLocation }, plusHours(t.startedAt as Date, 1.5));
    if (t.deliveredAt) log(driverUid, 'status_change', 'Trip', id, { status: 'in_transit' }, { status: 'delivered' }, t.deliveredAt);
    if (t.cancelledAt) log(U.manager, 'status_change', 'Trip', id, { status: 'pending' }, { status: 'cancelled', cancelReason: t.cancelReason }, t.cancelledAt);
  });
  log(U.admin, 'create', 'User', U.dispatcher, null, { name: member('dispatcher').name, email: member('dispatcher').email }, at(200));
  log(U.manager, 'update', 'Vehicle', VH.fsd8812, { status: 'available' }, { status: 'maintenance' }, at(3, 11));
  log(U.accountant, 'approve', 'Expense', 1, { status: 'pending' }, { status: 'approved' }, at(140, 16));
  log(U.admin, 'login', 'User', U.admin, null, null, at(1, 10));
  await insert(exec, 'audit_logs', audits);

  // ---------------- a few notifications ----------------
  await insert(exec, 'notifications', [
    { userId: U.accountant, type: 'expense_submitted', title: '4 expenses waiting for approval', message: 'Tyre repair, toll, fuel and allowance from drivers on active trips.', link: '/expenses?status=pending', isRead: false },
    { userId: U.dispatcher, type: 'trip_status', title: 'New order TR-1049', message: 'Faisalabad → Lahore needs a vehicle and driver.', link: `/trips/${tripId(1049)}`, isRead: false },
    { userId: U.dispatcher, type: 'trip_status', title: 'TR-1045 is delayed', message: 'Reason: Road blocked near Pir Mahal due to protest', link: `/trips/${tripId(1045)}`, isRead: false },
    { userId: U.manager, type: 'trip_status', title: 'TR-1045 is delayed', message: 'Reason: Road blocked near Pir Mahal due to protest', link: `/trips/${tripId(1045)}`, isRead: false },
    { userId: U.maint, type: 'maintenance_request', title: 'Repair request: LES-7781', message: 'Brake noise on front wheels (high priority) raised by Naveed Akhtar.', link: '/maintenance', isRead: false },
    { userId: U.shahid, type: 'trip_assigned', title: 'New trip TR-1048', message: 'Faisalabad → Gujranwala with FSD-2210.', link: `/trips/${tripId(1048)}`, isRead: false },
    { userId: U.imran, type: 'system', title: 'Welcome to FleetFlow', message: 'Your trips, status updates and expenses are all in one place.', link: '/dashboard', isRead: true },
  ].map((n) => ({ companyId: C, ...n })));

  return { users: users.length + 1, vehicles: vehicles.length, drivers: 6, trips: trips.length, expenses: expenses.length, fuelLogs: fuel.length };
}
