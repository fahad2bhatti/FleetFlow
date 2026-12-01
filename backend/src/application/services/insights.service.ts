import { EntityTarget, In, ObjectLiteral } from 'typeorm';
import { AppDataSource } from '../../infra/database/data-source';
import { Company, Driver, Expense, FuelLog, Maintenance, Trip, Vehicle } from '../../domain/entities';
import {
  ACTIVE_TRIP_STATUSES, DriverStatus, ExpenseStatus, MaintenanceStatus, NotificationType, RoleName, TripStatus, VehicleStatus,
} from '../../domain/enums';
import { daysUntil } from '../../domain/tripRules';
import { serviceInfo } from '../../domain/vehicleRules';
import { env } from '../../infra/config/env';
import { Ctx } from '../common/context';
import { driverService } from './fleet.service';
import { fuelService } from './operations.service';
import { notificationService } from './notification.service';

export interface Range {
  from?: string;
  to?: string;
}

/** Default range: the last 6 months including this one. */
function range(r: Range): { from: string; to: string } {
  const to = r.to ?? new Date().toISOString().slice(0, 10);
  const f = new Date();
  f.setMonth(f.getMonth() - 5, 1);
  return { from: r.from ?? f.toISOString().slice(0, 10), to };
}

const num = (v: unknown) => Number(v ?? 0);

// ===================================================================
// Alerts: document expiry + service due
// ===================================================================
export interface AlertItem {
  type: NotificationType;
  severity: 'expired' | 'soon';
  title: string;
  message: string;
  daysLeft: number | null;
  link: string;
  key: string;
}

async function collectAlerts(companyId: number, daysAhead = env.alertDaysAhead): Promise<AlertItem[]> {
  const [drivers, vehicles] = await Promise.all([
    AppDataSource.getRepository(Driver).find({ where: { companyId } }),
    AppDataSource.getRepository(Vehicle).find({ where: { companyId } }),
  ]);
  const items: AlertItem[] = [];
  const push = (type: NotificationType, what: string, name: string, date: string | null, link: string, id: number) => {
    if (!date) return;
    const left = daysUntil(date);
    if (left > daysAhead) return;
    items.push({
      type,
      severity: left < 0 ? 'expired' : 'soon',
      title: left < 0 ? `${what} expired: ${name}` : `${what} expires in ${left} day${left === 1 ? '' : 's'}: ${name}`,
      message: `${name}'s ${what.toLowerCase()} ${left < 0 ? 'expired' : 'expires'} on ${date}.`,
      daysLeft: left,
      link,
      key: `${type}-${id}-${date}-${left < 0 ? 'expired' : 'soon'}`,
    });
  };
  for (const d of drivers) push(NotificationType.LICENSE_EXPIRY, 'Licence', d.fullName, d.licenseExpiry, `/drivers/${d.id}`, d.id);
  for (const v of vehicles) {
    push(NotificationType.INSURANCE_EXPIRY, 'Insurance', v.registrationNumber, v.insuranceExpiry, `/vehicles/${v.id}`, v.id);
    push(NotificationType.REGISTRATION_EXPIRY, 'Registration', v.registrationNumber, v.registrationExpiry, `/vehicles/${v.id}`, v.id);
    const s = serviceInfo(v);
    if (s.isDueSoon) {
      items.push({
        type: NotificationType.SERVICE_DUE,
        severity: s.isDue ? 'expired' : 'soon',
        title: s.isDue ? `Service overdue: ${v.registrationNumber}` : `Service due soon: ${v.registrationNumber}`,
        message: `Next service at ${s.nextServiceKm.toLocaleString()} km${s.nextServiceDate ? ` or on ${s.nextServiceDate}` : ''} (${s.kmLeft.toLocaleString()} km left).`,
        daysLeft: s.daysLeft,
        link: `/vehicles/${v.id}`,
        key: `service-${v.id}-${s.nextServiceKm}-${s.isDue ? 'due' : 'soon'}`,
      });
    }
  }
  return items.sort((a, b) => (a.daysLeft ?? -999) - (b.daysLeft ?? -999));
}

export const alertService = {
  upcoming(ctx: Ctx) {
    return collectAlerts(ctx.companyId);
  },

  /**
   * Run by node-cron every morning (and from POST /alerts/run for demos).
   * Creates in-app notifications; the dedupe key stops repeats.
   */
  async runDaily(): Promise<{ companies: number; created: number }> {
    const companies = await AppDataSource.getRepository(Company).find({ where: { isActive: true } });
    let created = 0;
    for (const c of companies) {
      const items = await collectAlerts(c.id);
      for (const a of items) {
        const roles =
          a.type === NotificationType.SERVICE_DUE
            ? [RoleName.FLEET_MANAGER, RoleName.MAINTENANCE_STAFF]
            : a.type === NotificationType.LICENSE_EXPIRY
              ? [RoleName.FLEET_MANAGER, RoleName.DISPATCHER]
              : [RoleName.FLEET_MANAGER];
        created += await notificationService.notifyRoles(c.id, roles, { type: a.type, title: a.title, message: a.message, link: a.link, dedupeKey: a.key });
        // The driver also hears about their own licence
        if (a.type === NotificationType.LICENSE_EXPIRY) {
          const id = Number(a.link.split('/').pop());
          const driver = await AppDataSource.getRepository(Driver).findOne({ where: { id } });
          if (driver?.userId && (await notificationService.notifyUser(c.id, driver.userId, { type: a.type, title: a.title, message: a.message, link: '/profile', dedupeKey: a.key }))) created++;
        }
      }
    }
    return { companies: companies.length, created };
  },
};

// ===================================================================
// Dashboard (different content per role)
// ===================================================================
async function monthlySeries(companyId: number, r: { from: string; to: string }) {
  const [revenue, expenses, fuel] = await Promise.all([
    AppDataSource.getRepository(Trip)
      .createQueryBuilder('t')
      .select(`TO_CHAR(t.deliveredAt, 'YYYY-MM')`, 'month')
      .addSelect('SUM(t.revenue)', 'value')
      .where('t.companyId = :c AND t.status = :s AND t.deliveredAt >= :from AND t.deliveredAt < (CAST(:to AS date) + 1)', { c: companyId, s: TripStatus.DELIVERED, ...r })
      .groupBy('month')
      .getRawMany(),
    AppDataSource.getRepository(Expense)
      .createQueryBuilder('e')
      .select(`TO_CHAR(e.expenseDate, 'YYYY-MM')`, 'month')
      .addSelect('SUM(e.amount)', 'value')
      .where('e.companyId = :c AND e.status = :s AND e.expenseDate BETWEEN :from AND :to', { c: companyId, s: ExpenseStatus.APPROVED, ...r })
      .groupBy('month')
      .getRawMany(),
    AppDataSource.getRepository(FuelLog)
      .createQueryBuilder('f')
      .select(`TO_CHAR(f.filledAt, 'YYYY-MM')`, 'month')
      .addSelect('SUM(f.totalCost)', 'value')
      .addSelect('SUM(f.litres)', 'litres')
      .where('f.companyId = :c AND f.filledAt BETWEEN :from AND :to', { c: companyId, ...r })
      .groupBy('month')
      .getRawMany(),
  ]);
  // Fill every month in the range so charts have no gaps
  const months: string[] = [];
  const d = new Date(r.from.slice(0, 7) + '-01');
  const end = r.to.slice(0, 7);
  while (d.toISOString().slice(0, 7) <= end && months.length < 36) {
    months.push(d.toISOString().slice(0, 7));
    d.setMonth(d.getMonth() + 1);
  }
  const pick = (rows: { month: string; value: string }[], m: string) => num(rows.find((x) => x.month === m)?.value);
  return months.map((m) => {
    const rev = pick(revenue, m);
    const exp = pick(expenses, m);
    return { month: m, revenue: rev, expenses: exp, fuel: pick(fuel, m), litres: num(fuel.find((x) => x.month === m)?.litres), profit: rev - exp };
  });
}

export const dashboardService = {
  async get(ctx: Ctx) {
    const c = ctx.companyId;
    const tripRepo = AppDataSource.getRepository(Trip);

    // ---- Driver: only their own work ----
    if (ctx.role === RoleName.DRIVER) {
      const driverId = ctx.driverId ?? -1;
      const [activeTrips, recentTrips, myExpenses, perf] = await Promise.all([
        tripRepo.find({ where: { companyId: c, driverId, status: In(ACTIVE_TRIP_STATUSES) }, relations: ['vehicle'], order: { scheduledAt: 'ASC' } }),
        tripRepo.find({ where: { companyId: c, driverId }, relations: ['vehicle'], order: { scheduledAt: 'DESC' }, take: 8 }),
        AppDataSource.getRepository(Expense)
          .createQueryBuilder('e')
          .select('e.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .addSelect('COALESCE(SUM(e.amount),0)', 'amount')
          .where('e.companyId = :c AND e.submittedById = :u', { c, u: ctx.userId })
          .groupBy('e.status')
          .getRawMany(),
        driverService.performance(c, [driverId]),
      ]);
      const driver = await AppDataSource.getRepository(Driver).findOne({ where: { id: driverId } });
      return {
        role: ctx.role,
        driver: driver ? { ...driver, licenseDaysLeft: daysUntil(driver.licenseExpiry) } : null,
        activeTrips,
        recentTrips,
        expenses: myExpenses.map((e) => ({ status: e.status, count: num(e.count), amount: num(e.amount) })),
        performance: perf[0] ?? null,
      };
    }

    const r = range({});
    const [vehicleCounts, driverCounts, tripCounts, recentTrips, alerts, series, pendingExpenses, openMaintenance] = await Promise.all([
      AppDataSource.getRepository(Vehicle).createQueryBuilder('v').select('v.status', 'status').addSelect('COUNT(*)', 'count').where('v.companyId = :c', { c }).groupBy('v.status').getRawMany(),
      AppDataSource.getRepository(Driver).createQueryBuilder('d').select('d.status', 'status').addSelect('COUNT(*)', 'count').where('d.companyId = :c', { c }).groupBy('d.status').getRawMany(),
      tripRepo.createQueryBuilder('t').select('t.status', 'status').addSelect('COUNT(*)', 'count').where('t.companyId = :c', { c }).groupBy('t.status').getRawMany(),
      tripRepo.find({ where: { companyId: c }, relations: ['vehicle', 'driver'], order: { updatedAt: 'DESC' }, take: 8 }),
      collectAlerts(c),
      monthlySeries(c, r),
      AppDataSource.getRepository(Expense)
        .createQueryBuilder('e')
        .select('COUNT(*)', 'count')
        .addSelect('COALESCE(SUM(e.amount),0)', 'amount')
        .where('e.companyId = :c AND e.status = :s', { c, s: ExpenseStatus.PENDING })
        .getRawOne(),
      AppDataSource.getRepository(Maintenance).find({
        where: { companyId: c, status: In([MaintenanceStatus.REQUESTED, MaintenanceStatus.SCHEDULED, MaintenanceStatus.IN_PROGRESS]) },
        relations: ['vehicle'],
        order: { createdAt: 'DESC' },
        take: 8,
      }),
    ]);

    const sumBy = (rows: { status: string; count: string }[], keys?: string[]) =>
      rows.filter((x) => !keys || keys.includes(x.status)).reduce((s, x) => s + num(x.count), 0);
    const totalVehicles = sumBy(vehicleCounts);
    const onTrip = sumBy(vehicleCounts, [VehicleStatus.ON_TRIP]);

    return {
      role: ctx.role,
      cards: {
        totalVehicles,
        activeTrips: sumBy(tripCounts, ACTIVE_TRIP_STATUSES),
        totalDrivers: sumBy(driverCounts),
        underMaintenance: sumBy(vehicleCounts, [VehicleStatus.MAINTENANCE]),
        availableVehicles: sumBy(vehicleCounts, [VehicleStatus.AVAILABLE]),
        availableDrivers: sumBy(driverCounts, [DriverStatus.AVAILABLE]),
        pendingTrips: sumBy(tripCounts, [TripStatus.PENDING]),
        pendingExpenses: num(pendingExpenses?.count),
        pendingExpenseAmount: num(pendingExpenses?.amount),
        openMaintenance: openMaintenance.length,
        utilization: totalVehicles ? Math.round((onTrip / totalVehicles) * 100) : 0,
      },
      tripsByStatus: Object.values(TripStatus).map((s) => ({ status: s, count: sumBy(tripCounts, [s]) })),
      vehiclesByStatus: Object.values(VehicleStatus).map((s) => ({ status: s, count: sumBy(vehicleCounts, [s]) })),
      monthly: series,
      recentTrips,
      alerts: alerts.slice(0, 10),
      openMaintenance,
    };
  },
};

// ===================================================================
// Reports (all accept ?from=YYYY-MM-DD&to=YYYY-MM-DD and ?format=csv)
// ===================================================================
export const reportService = {
  async revenue(companyId: number, rr: Range) {
    return monthlySeries(companyId, range(rr));
  },

  async fuel(companyId: number, rr: Range) {
    const r = range(rr);
    const ctx = { companyId } as Ctx;
    const eff = await fuelService.efficiency(ctx, r);
    return { byVehicle: eff.vehicles, monthly: eff.monthly };
  },

  /** % of days in the range each vehicle spent on trips, plus km and revenue. */
  async utilization(companyId: number, rr: Range) {
    const r = range(rr);
    const days = Math.max(1, Math.round((+new Date(r.to) - +new Date(r.from)) / 86_400_000) + 1);
    const rows = await AppDataSource.getRepository(Vehicle)
      .createQueryBuilder('v')
      .leftJoin('v.vehicleType', 'vt')
      .leftJoin(Trip, 't', `t.vehicleId = v.id AND t.status IN ('in_transit','delayed','delivered') AND t.startedAt >= :from AND t.startedAt < (CAST(:to AS date) + 1)`, r)
      .select('v.id', 'vehicleId')
      .addSelect('v.registrationNumber', 'registrationNumber')
      .addSelect('vt.name', 'vehicleType')
      .addSelect('v.status', 'status')
      .addSelect('COUNT(t.id)', 'trips')
      .addSelect('COALESCE(SUM(t.distanceKm),0)', 'km')
      .addSelect('COALESCE(SUM(t.revenue),0)', 'revenue')
      .addSelect(`COALESCE(SUM(EXTRACT(EPOCH FROM (COALESCE(t.deliveredAt, now()) - t.startedAt)) / 3600), 0)`, 'hoursOnTrip')
      .where('v.companyId = :c', { c: companyId })
      .groupBy('v.id')
      .addGroupBy('vt.name')
      .orderBy('v.registrationNumber')
      .getRawMany();
    return rows.map((x) => ({
      vehicleId: num(x.vehicleId),
      registrationNumber: x.registrationNumber,
      vehicleType: x.vehicleType,
      status: x.status,
      trips: num(x.trips),
      km: num(x.km),
      revenue: num(x.revenue),
      hoursOnTrip: Math.round(num(x.hoursOnTrip)),
      utilization: Math.min(100, Math.round((num(x.hoursOnTrip) / (days * 24)) * 1000) / 10),
    }));
  },

  async drivers(companyId: number) {
    const [perf, drivers] = await Promise.all([
      driverService.performance(companyId),
      AppDataSource.getRepository(Driver).find({ where: { companyId }, order: { fullName: 'ASC' } }),
    ]);
    const map = new Map(perf.map((p) => [p.driverId, p]));
    return drivers.map((d) => {
      const p = map.get(d.id);
      return {
        driverId: d.id,
        fullName: d.fullName,
        status: d.status,
        licenseExpiry: d.licenseExpiry,
        totalTrips: p?.totalTrips ?? 0,
        completed: p?.completed ?? 0,
        onTimeRate: p?.onTimeRate ?? 0,
        delayed: p?.delayed ?? 0,
        cancelled: p?.cancelled ?? 0,
        accidents: p?.accidents ?? 0,
        km: p?.km ?? 0,
        revenue: p?.revenue ?? 0,
      };
    });
  },

  async maintenance(companyId: number, rr: Range) {
    const r = range(rr);
    const base = () =>
      AppDataSource.getRepository(Maintenance)
        .createQueryBuilder('m')
        .where(`m.companyId = :c AND m.status = 'completed' AND m.completedDate BETWEEN :from AND :to`, { c: companyId, ...r });
    const [byVehicle, byType] = await Promise.all([
      base()
        .leftJoin('m.vehicle', 'v')
        .select('v.registrationNumber', 'registrationNumber')
        .addSelect('COUNT(*)', 'jobs')
        .addSelect('SUM(m.cost)', 'cost')
        .groupBy('v.registrationNumber')
        .orderBy('cost', 'DESC')
        .getRawMany(),
      base().select('m.type', 'type').addSelect('COUNT(*)', 'jobs').addSelect('SUM(m.cost)', 'cost').groupBy('m.type').getRawMany(),
    ]);
    return {
      byVehicle: byVehicle.map((x) => ({ registrationNumber: x.registrationNumber, jobs: num(x.jobs), cost: num(x.cost) })),
      byType: byType.map((x) => ({ type: x.type, jobs: num(x.jobs), cost: num(x.cost) })),
    };
  },

  /** Profit per delivered trip (revenue minus approved expenses). */
  async tripProfit(companyId: number, rr: Range) {
    const r = range(rr);
    const rows = await AppDataSource.getRepository(Trip)
      .createQueryBuilder('t')
      .leftJoin('t.vehicle', 'v')
      .leftJoin('t.driver', 'd')
      .leftJoin(Expense, 'e', `e.tripId = t.id AND e.status = 'approved'`)
      .select('t.id', 'tripId')
      .addSelect('t.tripNumber', 'tripNumber')
      .addSelect('t.origin', 'origin')
      .addSelect('t.destination', 'destination')
      .addSelect('t.deliveredAt', 'deliveredAt')
      .addSelect('v.registrationNumber', 'vehicle')
      .addSelect('d.fullName', 'driver')
      .addSelect('t.distanceKm', 'distanceKm')
      .addSelect('t.revenue', 'revenue')
      .addSelect('COALESCE(SUM(e.amount),0)', 'cost')
      .where(`t.companyId = :c AND t.status = 'delivered' AND t.deliveredAt >= :from AND t.deliveredAt < (CAST(:to AS date) + 1)`, { c: companyId, ...r })
      .groupBy('t.id')
      .addGroupBy('v.registrationNumber')
      .addGroupBy('d.fullName')
      .orderBy('t.deliveredAt', 'DESC')
      .getRawMany();
    return rows.map((x) => ({
      tripId: num(x.tripId),
      tripNumber: x.tripNumber,
      route: `${x.origin} → ${x.destination}`,
      deliveredAt: x.deliveredAt,
      vehicle: x.vehicle,
      driver: x.driver,
      distanceKm: num(x.distanceKm),
      revenue: num(x.revenue),
      cost: num(x.cost),
      profit: num(x.revenue) - num(x.cost),
    }));
  },

  /** Expense per vehicle (approved expenses + fuel logs + completed maintenance). */
  async vehicleCost(companyId: number, rr: Range) {
    const r = range(rr);
    const vehicles = await AppDataSource.getRepository(Vehicle).find({ where: { companyId }, order: { registrationNumber: 'ASC' } });
    const sumBy = async (entity: EntityTarget<ObjectLiteral>, alias: string, amount: string, dateCol: string, extra = '') =>
      AppDataSource.getRepository(entity)
        .createQueryBuilder(alias)
        .select(`${alias}.vehicleId`, 'vehicleId')
        .addSelect(`SUM(${alias}.${amount})`, 'total')
        .where(`${alias}.companyId = :c AND ${alias}.${dateCol} BETWEEN :from AND :to ${extra}`, { c: companyId, ...r })
        .groupBy(`${alias}.vehicleId`)
        .getRawMany();
    const [exp, fuel, maint] = await Promise.all([
      sumBy(Expense, 'e', 'amount', 'expenseDate', `AND e.status = 'approved' AND e.type <> 'fuel'`),
      sumBy(FuelLog, 'f', 'totalCost', 'filledAt'),
      sumBy(Maintenance, 'm', 'cost', 'completedDate', `AND m.status = 'completed'`),
    ]);
    const get = (rows: { vehicleId: number; total: string }[], id: number) => num(rows.find((x) => num(x.vehicleId) === id)?.total);
    return vehicles.map((v) => {
      const fuelCost = get(fuel, v.id);
      const other = get(exp, v.id);
      const maintenance = get(maint, v.id);
      return { vehicleId: v.id, registrationNumber: v.registrationNumber, fuel: fuelCost, tripExpenses: other, maintenance, total: fuelCost + other + maintenance };
    });
  },
};
