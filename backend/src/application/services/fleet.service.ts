import { z } from 'zod';
import { In, SelectQueryBuilder } from 'typeorm';
import { AppDataSource } from '../../infra/database/data-source';
import { scoped } from '../../infra/repositories/scoped';
import { AccidentRecord, Driver, FuelLog, Maintenance, Role, Trip, User, Vehicle, VehicleType } from '../../domain/entities';
import { ACTIVE_TRIP_STATUSES, DriverStatus, RoleName, TripStatus, VehicleStatus } from '../../domain/enums';
import { BusinessRuleError, ConflictError, NotFoundError } from '../../domain/errors';
import { daysUntil } from '../../domain/tripRules';
import { serviceInfo } from '../../domain/vehicleRules';
import { hashPassword } from '../../infra/security/password';
import { CrudService } from '../common/CrudService';
import { Ctx } from '../common/context';
import { ListQuery } from '../common/listQuery';
import { accidentSchema, driverSchema, vehicleSchema, vehicleTypeSchema } from '../dtos/schemas';
import { auditService } from './audit.service';

// ===================================================================
// Vehicle types (the course "Category" entity)
// ===================================================================
class VehicleTypeService extends CrudService<VehicleType> {
  constructor() {
    super(VehicleType, {
      name: 'VehicleType',
      alias: 'vt',
      searchFields: ['vt.name', 'vt.description'],
      sortFields: { name: 'vt.name', capacityKg: 'vt.capacityKg', createdAt: 'vt.createdAt' },
      defaultSort: ['vt.name', 'ASC'],
    });
  }

  /** Adds how many vehicles use each type. */
  async listWithCounts(ctx: Ctx, q: ListQuery) {
    const page = await this.list(ctx, q);
    const ids = page.data.map((t) => t.id);
    const counts = ids.length
      ? await AppDataSource.getRepository(Vehicle)
          .createQueryBuilder('v')
          .select('v.vehicleTypeId', 'id')
          .addSelect('COUNT(*)', 'count')
          .where('v.vehicleTypeId IN (:...ids)', { ids })
          .groupBy('v.vehicleTypeId')
          .getRawMany<{ id: number; count: string }>()
      : [];
    const map = new Map(counts.map((c) => [Number(c.id), Number(c.count)]));
    return { ...page, data: page.data.map((t) => ({ ...t, vehicleCount: map.get(t.id) ?? 0 })) };
  }

  createType(ctx: Ctx, input: z.infer<typeof vehicleTypeSchema>) {
    return this.create(ctx, input);
  }
}
export const vehicleTypeService = new VehicleTypeService();

// ===================================================================
// Vehicles
// ===================================================================
async function assertType(ctx: Ctx, vehicleTypeId?: number | null) {
  if (!vehicleTypeId) return;
  const found = await scoped(VehicleType, ctx.companyId).findOne({ id: vehicleTypeId });
  if (!found) throw new NotFoundError('Vehicle type');
}

async function hasActiveTrip(field: 'vehicleId' | 'driverId', id: number) {
  return (await AppDataSource.getRepository(Trip).count({ where: { [field]: id, status: In(ACTIVE_TRIP_STATUSES) } })) > 0;
}

class VehicleService extends CrudService<Vehicle> {
  constructor() {
    super(Vehicle, {
      name: 'Vehicle',
      alias: 'v',
      relations: ['vehicleType'],
      searchFields: ['v.registrationNumber', 'v.brand', 'v.model', 'vehicleType.name'],
      filterFields: ['status', 'vehicleTypeId'],
      sortFields: {
        registrationNumber: 'v.registrationNumber',
        brand: 'v.brand',
        status: 'v.status',
        odometerKm: 'v.odometerKm',
        insuranceExpiry: 'v.insuranceExpiry',
        registrationExpiry: 'v.registrationExpiry',
        createdAt: 'v.createdAt',
      },
      defaultSort: ['v.registrationNumber', 'ASC'],
      dateField: 'v.purchaseDate',
    });
  }

  async listVehicles(ctx: Ctx, q: ListQuery) {
    const page = await this.list(ctx, q, (qb) => {
      // ?expiring=30 -> insurance or registration expires within 30 days (or already expired)
      if (q.expiring) {
        qb.andWhere('(v.insuranceExpiry <= CURRENT_DATE + CAST(:days AS int) OR v.registrationExpiry <= CURRENT_DATE + CAST(:days AS int))', {
          days: Number(q.expiring) || 30,
        });
      }
    });
    return { ...page, data: page.data.map((v) => ({ ...v, service: serviceInfo(v) })) };
  }

  async createVehicle(ctx: Ctx, input: z.infer<typeof vehicleSchema>) {
    await assertType(ctx, input.vehicleTypeId);
    if (input.status === VehicleStatus.ON_TRIP) throw new BusinessRuleError('A new vehicle cannot start as "on trip"');
    return this.create(ctx, { ...input, lastServiceOdometerKm: input.lastServiceOdometerKm ?? input.odometerKm ?? 0 });
  }

  async updateVehicle(ctx: Ctx, id: number, input: Partial<z.infer<typeof vehicleSchema>>) {
    await assertType(ctx, input.vehicleTypeId);
    const current = await this.load(ctx, id);
    if (input.status && input.status !== current.status) {
      // "on_trip" is controlled by the trip workflow, not by hand
      if (input.status === VehicleStatus.ON_TRIP || current.status === VehicleStatus.ON_TRIP) {
        throw new BusinessRuleError('Trip status controls "on trip". Finish or cancel the trip first.');
      }
      if (input.status === VehicleStatus.MAINTENANCE && (await hasActiveTrip('vehicleId', id))) {
        throw new BusinessRuleError('This vehicle is assigned to an active trip. Reassign or cancel the trip first.');
      }
    }
    if (input.odometerKm !== undefined && input.odometerKm < current.odometerKm) {
      throw new BusinessRuleError(`Odometer cannot go down (current ${current.odometerKm} km)`);
    }
    return this.update(ctx, id, input);
  }

  async removeVehicle(ctx: Ctx, id: number) {
    if (await hasActiveTrip('vehicleId', id)) throw new BusinessRuleError('Vehicle has an active trip and cannot be deleted');
    return this.remove(ctx, id);
  }

  /** Vehicle profile page: details + service info + history + fuel efficiency. */
  async detail(ctx: Ctx, id: number) {
    const vehicle = await this.get(ctx, id);
    const tripsRepo = AppDataSource.getRepository(Trip);
    const [recentTrips, maintenance, fuel, tripStats] = await Promise.all([
      tripsRepo.find({ where: { companyId: ctx.companyId, vehicleId: id }, relations: ['driver'], order: { scheduledAt: 'DESC' }, take: 10 }),
      AppDataSource.getRepository(Maintenance).find({ where: { companyId: ctx.companyId, vehicleId: id }, relations: ['supplier'], order: { createdAt: 'DESC' } }),
      AppDataSource.getRepository(FuelLog).find({ where: { companyId: ctx.companyId, vehicleId: id }, order: { filledAt: 'ASC', odometerKm: 'ASC' } }),
      tripsRepo
        .createQueryBuilder('t')
        .select('COUNT(*)', 'total')
        .addSelect(`COUNT(*) FILTER (WHERE t.status = 'delivered')`, 'delivered')
        .addSelect(`COALESCE(SUM(t.distanceKm) FILTER (WHERE t.status = 'delivered'), 0)`, 'km')
        .addSelect(`COALESCE(SUM(t.revenue) FILTER (WHERE t.status = 'delivered'), 0)`, 'revenue')
        .where('t.companyId = :c AND t.vehicleId = :id', { c: ctx.companyId, id })
        .getRawOne(),
    ]);
    const litres = fuel.slice(1).reduce((s, f) => s + f.litres, 0);
    const kmDriven = fuel.length > 1 ? fuel[fuel.length - 1].odometerKm - fuel[0].odometerKm : 0;
    return {
      ...vehicle,
      service: serviceInfo(vehicle),
      insuranceDaysLeft: vehicle.insuranceExpiry ? daysUntil(vehicle.insuranceExpiry) : null,
      registrationDaysLeft: vehicle.registrationExpiry ? daysUntil(vehicle.registrationExpiry) : null,
      stats: {
        trips: Number(tripStats?.total ?? 0),
        delivered: Number(tripStats?.delivered ?? 0),
        km: Number(tripStats?.km ?? 0),
        revenue: Number(tripStats?.revenue ?? 0),
        fuelCost: fuel.reduce((s, f) => s + f.totalCost, 0),
        maintenanceCost: maintenance.filter((m) => m.status === 'completed').reduce((s, m) => s + m.cost, 0),
        kmPerLitre: litres > 0 ? Math.round((kmDriven / litres) * 100) / 100 : null,
      },
      recentTrips,
      maintenance,
      fuelLogs: fuel.slice(-10).reverse(),
    };
  }
}
export const vehicleService = new VehicleService();

// ===================================================================
// Drivers
// ===================================================================
type DriverInput = z.infer<typeof driverSchema>;

class DriverService extends CrudService<Driver> {
  constructor() {
    super(Driver, {
      name: 'Driver',
      alias: 'd',
      relations: ['assignedVehicle', 'user'],
      searchFields: ['d.fullName', 'd.phone', 'd.licenseNumber', 'd.cnic'],
      filterFields: ['status', 'assignedVehicleId'],
      sortFields: { fullName: 'd.fullName', licenseExpiry: 'd.licenseExpiry', status: 'd.status', createdAt: 'd.createdAt' },
      defaultSort: ['d.fullName', 'ASC'],
    });
  }

  protected baseQuery(ctx: Ctx): SelectQueryBuilder<Driver> {
    // Join the user but only expose safe columns
    return this.repo(ctx)
      .qb('d')
      .leftJoinAndSelect('d.assignedVehicle', 'assignedVehicle')
      .leftJoin('d.user', 'user')
      .addSelect(['user.id', 'user.email', 'user.isActive']);
  }

  async listDrivers(ctx: Ctx, q: ListQuery) {
    const page = await this.list(ctx, q, (qb) => {
      if (q.license === 'expired') qb.andWhere('d.licenseExpiry < CURRENT_DATE');
      if (q.license === 'expiring') qb.andWhere('d.licenseExpiry <= CURRENT_DATE + 30');
      if (q.license === 'valid') qb.andWhere('d.licenseExpiry >= CURRENT_DATE');
    });
    return { ...page, data: page.data.map((d) => this.withLicense(d)) };
  }

  private withLicense(d: Driver) {
    const daysLeft = daysUntil(d.licenseExpiry);
    return { ...d, licenseDaysLeft: daysLeft, licenseStatus: daysLeft < 0 ? 'expired' : daysLeft <= 30 ? 'expiring' : 'valid' };
  }

  private async checkLinks(ctx: Ctx, input: Partial<DriverInput>, driverId?: number) {
    if (input.assignedVehicleId) {
      const v = await scoped(Vehicle, ctx.companyId).findOne({ id: input.assignedVehicleId });
      if (!v) throw new NotFoundError('Vehicle');
    }
    if (input.userId) {
      const u = await scoped(User, ctx.companyId).findOne({ id: input.userId }, ['role']);
      if (!u) throw new NotFoundError('User');
      if (u.role.name !== RoleName.DRIVER) throw new BusinessRuleError('The linked user must have the Driver role');
      const taken = await AppDataSource.getRepository(Driver).findOne({ where: { userId: input.userId } });
      if (taken && taken.id !== driverId) throw new ConflictError('This user is already linked to another driver');
    }
  }

  /** Creates the driver; with email + password it also creates their login account. */
  async createDriver(ctx: Ctx, input: DriverInput) {
    await this.checkLinks(ctx, input);
    if (input.status === DriverStatus.ON_TRIP) throw new BusinessRuleError('A new driver cannot start as "on trip"');
    const { email, password, ...data } = input;

    return AppDataSource.transaction(async (m) => {
      let userId = data.userId ?? null;
      if (email && password) {
        if (await m.getRepository(User).findOne({ where: { email } })) throw new ConflictError('This email is already registered');
        const role = await m.getRepository(Role).findOneOrFail({ where: { name: RoleName.DRIVER } });
        const user = await m.getRepository(User).save(
          m.getRepository(User).create({ companyId: ctx.companyId, roleId: role.id, name: data.fullName, email, phone: data.phone, passwordHash: await hashPassword(password) }),
        );
        userId = user.id;
      }
      const driver = await m.getRepository(Driver).save(m.getRepository(Driver).create({ ...data, userId, companyId: ctx.companyId }));
      await auditService.log(ctx, 'create', 'Driver', driver.id, null, driver);
      return driver;
    }).then((d) => this.get(ctx, d.id).then((x) => this.withLicense(x)));
  }

  async updateDriver(ctx: Ctx, id: number, input: Partial<DriverInput>) {
    await this.checkLinks(ctx, input, id);
    const current = await this.load(ctx, id);
    if (input.status && input.status !== current.status) {
      if (input.status === DriverStatus.ON_TRIP || current.status === DriverStatus.ON_TRIP) {
        throw new BusinessRuleError('Trip status controls "on trip". Finish or cancel the trip first.');
      }
      if (input.status === DriverStatus.OFF_DUTY && (await hasActiveTrip('driverId', id))) {
        throw new BusinessRuleError('Driver has an active trip and cannot go off duty');
      }
    }
    const { email: _e, password: _p, ...data } = input;
    return this.withLicense(await this.update(ctx, id, data));
  }

  async removeDriver(ctx: Ctx, id: number) {
    if (await hasActiveTrip('driverId', id)) throw new BusinessRuleError('Driver has an active trip and cannot be deleted');
    return this.remove(ctx, id);
  }

  /** Performance numbers used on the driver page and in reports. */
  async performance(companyId: number, driverIds?: number[]) {
    const qb = AppDataSource.getRepository(Trip)
      .createQueryBuilder('t')
      .select('t.driverId', 'driverId')
      .addSelect('COUNT(*)', 'totalTrips')
      .addSelect(`COUNT(*) FILTER (WHERE t.status = 'delivered')`, 'completed')
      .addSelect(`COUNT(*) FILTER (WHERE t.status = 'delivered' AND (t.expectedDeliveryAt IS NULL OR t.deliveredAt <= t.expectedDeliveryAt))`, 'onTime')
      .addSelect(`COUNT(*) FILTER (WHERE t.status = 'delivered' AND t.deliveredAt > t.expectedDeliveryAt)`, 'late')
      .addSelect(`COUNT(*) FILTER (WHERE t.status = 'delayed')`, 'delayedNow')
      .addSelect(`COUNT(*) FILTER (WHERE t.status = 'cancelled')`, 'cancelled')
      .addSelect(`COALESCE(SUM(t.distanceKm) FILTER (WHERE t.status = 'delivered'), 0)`, 'km')
      .addSelect(`COALESCE(SUM(t.revenue) FILTER (WHERE t.status = 'delivered'), 0)`, 'revenue')
      .where('t.companyId = :c AND t.driverId IS NOT NULL', { c: companyId })
      .groupBy('t.driverId');
    if (driverIds?.length) qb.andWhere('t.driverId IN (:...ids)', { ids: driverIds });
    const rows = await qb.getRawMany();
    const accidents = await AppDataSource.getRepository(AccidentRecord)
      .createQueryBuilder('a')
      .select('a.driverId', 'driverId')
      .addSelect('COUNT(*)', 'count')
      .where('a.companyId = :c', { c: companyId })
      .groupBy('a.driverId')
      .getRawMany();
    const accMap = new Map(accidents.map((a) => [Number(a.driverId), Number(a.count)]));
    return rows.map((r) => {
      const completed = Number(r.completed);
      const onTime = Number(r.onTime);
      return {
        driverId: Number(r.driverId),
        totalTrips: Number(r.totalTrips),
        completed,
        onTime,
        late: Number(r.late),
        delayed: Number(r.late) + Number(r.delayedNow),
        cancelled: Number(r.cancelled),
        km: Number(r.km),
        revenue: Number(r.revenue),
        onTimeRate: completed ? Math.round((onTime / completed) * 1000) / 10 : 0,
        accidents: accMap.get(Number(r.driverId)) ?? 0,
      };
    });
  }

  async detail(ctx: Ctx, id: number) {
    const driver = this.withLicense(await this.get(ctx, id));
    const [perf] = await this.performance(ctx.companyId, [id]);
    const trips = await AppDataSource.getRepository(Trip).find({
      where: { companyId: ctx.companyId, driverId: id },
      relations: ['vehicle'],
      order: { scheduledAt: 'DESC' },
      take: 20,
    });
    const accidents = await AppDataSource.getRepository(AccidentRecord).find({
      where: { companyId: ctx.companyId, driverId: id },
      relations: ['vehicle'],
      order: { occurredAt: 'DESC' },
    });
    const activeTrip = trips.find((t) => ACTIVE_TRIP_STATUSES.includes(t.status)) ?? null;
    return {
      ...driver,
      performance: perf ?? { driverId: id, totalTrips: 0, completed: 0, onTime: 0, late: 0, delayed: 0, cancelled: 0, km: 0, revenue: 0, onTimeRate: 0, accidents: accidents.length },
      trips,
      accidents,
      activeTrip,
    };
  }
}
export const driverService = new DriverService();

// ===================================================================
// Accident records
// ===================================================================
class AccidentService extends CrudService<AccidentRecord> {
  constructor() {
    super(AccidentRecord, {
      name: 'AccidentRecord',
      alias: 'a',
      relations: ['driver', 'vehicle', 'trip'],
      searchFields: ['a.description', 'a.location', 'driver.fullName', 'vehicle.registrationNumber'],
      filterFields: ['severity', 'driverId', 'vehicleId'],
      sortFields: { occurredAt: 'a.occurredAt', severity: 'a.severity', damageCost: 'a.damageCost' },
      defaultSort: ['a.occurredAt', 'DESC'],
      dateField: 'a.occurredAt',
    });
  }

  private async check(ctx: Ctx, input: Partial<z.infer<typeof accidentSchema>>) {
    if (input.driverId && !(await scoped(Driver, ctx.companyId).findOne({ id: input.driverId }))) throw new NotFoundError('Driver');
    if (input.vehicleId && !(await scoped(Vehicle, ctx.companyId).findOne({ id: input.vehicleId }))) throw new NotFoundError('Vehicle');
    if (input.tripId && !(await scoped(Trip, ctx.companyId).findOne({ id: input.tripId }))) throw new NotFoundError('Trip');
  }

  async createAccident(ctx: Ctx, input: z.infer<typeof accidentSchema>) {
    await this.check(ctx, input);
    return this.create(ctx, input);
  }

  async updateAccident(ctx: Ctx, id: number, input: Partial<z.infer<typeof accidentSchema>>) {
    await this.check(ctx, input);
    return this.update(ctx, id, input);
  }
}
export const accidentService = new AccidentService();

export { hasActiveTrip, TripStatus };
