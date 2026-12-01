import { z } from 'zod';
import { In, SelectQueryBuilder } from 'typeorm';
import { AppDataSource } from '../../infra/database/data-source';
import { scoped } from '../../infra/repositories/scoped';
import { Delivery, Expense, FuelLog, Maintenance, Supplier, Trip, User, Vehicle } from '../../domain/entities';
import {
  ACTIVE_TRIP_STATUSES, DeliveryStatus, ExpenseStatus, MaintenanceStatus, MaintenanceType, NotificationType, RoleName, TripStatus, VehicleStatus,
} from '../../domain/enums';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../domain/errors';
import { MAINTENANCE_TRANSITIONS } from '../../domain/tripRules';
import { serviceInfo } from '../../domain/vehicleRules';
import { CrudService } from '../common/CrudService';
import { Ctx } from '../common/context';
import { ListQuery } from '../common/listQuery';
import {
  deliverySchema, expenseReviewSchema, expenseSchema, fuelLogSchema, maintenanceSchema, maintenanceStatusSchema,
} from '../dtos/schemas';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';

const isDriver = (ctx: Ctx) => ctx.role === RoleName.DRIVER;
const today = () => new Date().toISOString().slice(0, 10);

// ===================================================================
// Deliveries (drop-off points of a trip)
// ===================================================================
class DeliveryService extends CrudService<Delivery> {
  constructor() {
    super(Delivery, {
      name: 'Delivery',
      alias: 'dl',
      relations: ['trip'],
      searchFields: ['dl.customerName', 'dl.customerPhone', 'dl.address', 'dl.cargoDescription', 'trip.tripNumber'],
      filterFields: ['status', 'tripId'],
      sortFields: { customerName: 'dl.customerName', status: 'dl.status', deliveredAt: 'dl.deliveredAt', createdAt: 'dl.createdAt' },
      dateField: 'dl.createdAt',
    });
  }

  protected restrict(qb: SelectQueryBuilder<Delivery>, ctx: Ctx) {
    if (isDriver(ctx)) qb.andWhere('trip.driverId = :own', { own: ctx.driverId ?? -1 });
  }

  private async tripFor(ctx: Ctx, tripId: number) {
    const trip = await scoped(Trip, ctx.companyId).findOne({ id: tripId });
    if (!trip) throw new NotFoundError('Trip');
    return trip;
  }

  async createDelivery(ctx: Ctx, input: z.infer<typeof deliverySchema>) {
    const trip = await this.tripFor(ctx, input.tripId);
    if ([TripStatus.DELIVERED, TripStatus.CANCELLED].includes(trip.status)) throw new BusinessRuleError('This trip is already closed');
    return this.create(ctx, input);
  }

  async updateDelivery(ctx: Ctx, id: number, input: Partial<z.infer<typeof deliverySchema>>) {
    const current = await this.get(ctx, id); // drivers can only load their own
    if (isDriver(ctx)) {
      // Drivers may only record the hand-over, not change the order
      const { status, receivedBy, proofNotes, deliveredAt } = input;
      input = { status, receivedBy, proofNotes, deliveredAt };
    }
    if (input.tripId && input.tripId !== current.tripId) await this.tripFor(ctx, input.tripId);
    if (input.status === DeliveryStatus.DELIVERED && !input.deliveredAt && !current.deliveredAt) input.deliveredAt = new Date();
    return this.update(ctx, id, input);
  }
}
export const deliveryService = new DeliveryService();

// ===================================================================
// Expenses (driver submits, accountant approves)
// ===================================================================
class ExpenseService extends CrudService<Expense> {
  constructor() {
    super(Expense, {
      name: 'Expense',
      alias: 'e',
      relations: ['trip', 'vehicle'],
      searchFields: ['e.description', 'e.receiptNote', 'trip.tripNumber', 'vehicle.registrationNumber'],
      filterFields: ['status', 'type', 'tripId', 'vehicleId'],
      sortFields: { expenseDate: 'e.expenseDate', amount: 'e.amount', status: 'e.status', type: 'e.type', createdAt: 'e.createdAt' },
      defaultSort: ['e.expenseDate', 'DESC'],
      dateField: 'e.expenseDate',
    });
  }

  protected baseQuery(ctx: Ctx) {
    return super
      .baseQuery(ctx)
      .leftJoin('e.submittedBy', 'submittedBy')
      .addSelect(['submittedBy.id', 'submittedBy.name'])
      .leftJoin('e.reviewedBy', 'reviewedBy')
      .addSelect(['reviewedBy.id', 'reviewedBy.name']);
  }

  /** Drivers only see the expenses they submitted. */
  protected restrict(qb: SelectQueryBuilder<Expense>, ctx: Ctx) {
    if (isDriver(ctx)) qb.andWhere('e.submittedById = :me', { me: ctx.userId });
  }

  async listExpenses(ctx: Ctx, q: ListQuery) {
    const page = await this.list(ctx, q);
    // Totals for the cards above the table (same filters, no paging)
    const totals = await this.repo(ctx)
      .qb('e')
      .select('e.status', 'status')
      .addSelect('COALESCE(SUM(e.amount),0)', 'amount')
      .addSelect('COUNT(*)', 'count')
      .andWhere(isDriver(ctx) ? 'e.submittedById = :me' : '1=1', { me: ctx.userId })
      .groupBy('e.status')
      .getRawMany();
    return { ...page, totals: totals.map((t) => ({ status: t.status, amount: Number(t.amount), count: Number(t.count) })) };
  }

  private async resolveTrip(ctx: Ctx, tripId?: number | null) {
    if (!tripId) return null;
    const trip = await scoped(Trip, ctx.companyId).findOne({ id: tripId });
    if (!trip) throw new NotFoundError('Trip');
    if (isDriver(ctx) && trip.driverId !== ctx.driverId) throw new ForbiddenError('You can only add expenses to your own trips');
    if (trip.status === TripStatus.CANCELLED) throw new BusinessRuleError('Cannot add expenses to a cancelled trip');
    return trip;
  }

  async createExpense(ctx: Ctx, input: z.infer<typeof expenseSchema>) {
    if (isDriver(ctx) && !input.tripId) throw new BusinessRuleError('Choose the trip this expense belongs to');
    const trip = await this.resolveTrip(ctx, input.tripId);
    const vehicleId = trip?.vehicleId ?? input.vehicleId ?? null;
    if (vehicleId && !(await scoped(Vehicle, ctx.companyId).findOne({ id: vehicleId }))) throw new NotFoundError('Vehicle');

    const expense = await this.create(ctx, { ...input, vehicleId, submittedById: ctx.userId, status: ExpenseStatus.PENDING });
    await notificationService.notifyRoles(ctx.companyId, [RoleName.ACCOUNTANT], {
      type: NotificationType.EXPENSE_SUBMITTED,
      title: 'Expense waiting for approval',
      message: `${ctx.name} submitted ${input.type.replace('_', ' ')} PKR ${input.amount.toLocaleString('en-PK')}${trip ? ` for ${trip.tripNumber}` : ''}.`,
      link: '/expenses?status=pending',
    });
    return expense;
  }

  async updateExpense(ctx: Ctx, id: number, input: Partial<z.infer<typeof expenseSchema>>) {
    const current = await this.get(ctx, id);
    if (current.status !== ExpenseStatus.PENDING) throw new BusinessRuleError('Only pending expenses can be edited');
    if (isDriver(ctx) && current.submittedById !== ctx.userId) throw new ForbiddenError();
    if (input.tripId !== undefined) {
      const trip = await this.resolveTrip(ctx, input.tripId);
      if (trip?.vehicleId) input.vehicleId = trip.vehicleId;
    }
    return this.update(ctx, id, input);
  }

  async removeExpense(ctx: Ctx, id: number) {
    const current = await this.get(ctx, id);
    if (current.status === ExpenseStatus.APPROVED && ctx.role !== RoleName.SUPER_ADMIN) {
      throw new BusinessRuleError('Approved expenses cannot be deleted');
    }
    return this.remove(ctx, id);
  }

  /** Accountant approves or rejects. Only approved expenses count toward trip cost. */
  async review(ctx: Ctx, id: number, input: z.infer<typeof expenseReviewSchema>) {
    const exp = await this.load(ctx, id);
    if (exp.status !== ExpenseStatus.PENDING) throw new BusinessRuleError(`This expense is already ${exp.status}`);
    if (input.status === 'rejected' && !input.rejectionReason) throw new BusinessRuleError('Give a reason for rejecting');
    const before = { ...exp };
    exp.status = input.status as ExpenseStatus;
    exp.reviewedById = ctx.userId;
    exp.reviewedAt = new Date();
    exp.rejectionReason = input.status === 'rejected' ? input.rejectionReason ?? null : null;
    await AppDataSource.getRepository(Expense).save(exp);
    await auditService.log(ctx, input.status === 'approved' ? 'approve' : 'reject', 'Expense', id, before, exp);
    await notificationService.notifyUser(ctx.companyId, exp.submittedById, {
      type: NotificationType.EXPENSE_REVIEWED,
      title: `Expense ${input.status}`,
      message: `Your ${exp.type.replace('_', ' ')} expense of PKR ${exp.amount.toLocaleString('en-PK')} was ${input.status}${exp.rejectionReason ? `: ${exp.rejectionReason}` : ''}.`,
      link: '/expenses',
    });
    return this.get(ctx, id);
  }

  /** Approve many at once ("Approve all 3"). */
  async reviewMany(ctx: Ctx, ids: number[], status: 'approved' | 'rejected', rejectionReason?: string) {
    const results: Expense[] = [];
    for (const id of ids) results.push(await this.review(ctx, id, { status, rejectionReason }));
    return results;
  }
}
export const expenseService = new ExpenseService();

// ===================================================================
// Fuel logs + fuel efficiency analytics
// ===================================================================
class FuelService extends CrudService<FuelLog> {
  constructor() {
    super(FuelLog, {
      name: 'FuelLog',
      alias: 'f',
      relations: ['vehicle', 'trip', 'supplier'],
      searchFields: ['vehicle.registrationNumber', 'supplier.name', 'trip.tripNumber', 'f.notes'],
      filterFields: ['vehicleId', 'supplierId', 'tripId'],
      sortFields: { filledAt: 'f.filledAt', litres: 'f.litres', totalCost: 'f.totalCost', odometerKm: 'f.odometerKm' },
      defaultSort: ['f.filledAt', 'DESC'],
      dateField: 'f.filledAt',
    });
  }

  private async check(ctx: Ctx, input: Partial<z.infer<typeof fuelLogSchema>>) {
    if (input.vehicleId && !(await scoped(Vehicle, ctx.companyId).findOne({ id: input.vehicleId }))) throw new NotFoundError('Vehicle');
    if (input.tripId && !(await scoped(Trip, ctx.companyId).findOne({ id: input.tripId }))) throw new NotFoundError('Trip');
    if (input.supplierId && !(await scoped(Supplier, ctx.companyId).findOne({ id: input.supplierId }))) throw new NotFoundError('Supplier');
  }

  /** Keeps the vehicle odometer up to date from the fuel slip. */
  private async bumpOdometer(vehicleId: number, odometerKm: number) {
    await AppDataSource.getRepository(Vehicle)
      .createQueryBuilder()
      .update(Vehicle)
      .set({ odometerKm })
      .where('id = :id AND "odometerKm" < :km', { id: vehicleId, km: odometerKm })
      .execute();
  }

  async createLog(ctx: Ctx, input: z.infer<typeof fuelLogSchema>) {
    await this.check(ctx, input);
    const totalCost = Math.round(input.litres * input.pricePerLitre * 100) / 100;
    const log = await this.create(ctx, { ...input, totalCost, createdById: ctx.userId });
    await this.bumpOdometer(input.vehicleId, input.odometerKm);
    return log;
  }

  async updateLog(ctx: Ctx, id: number, input: Partial<z.infer<typeof fuelLogSchema>>) {
    await this.check(ctx, input);
    const current = await this.load(ctx, id);
    const litres = input.litres ?? current.litres;
    const price = input.pricePerLitre ?? current.pricePerLitre;
    const log = await this.update(ctx, id, { ...input, totalCost: Math.round(litres * price * 100) / 100 });
    if (input.odometerKm) await this.bumpOdometer(log.vehicleId, input.odometerKm);
    return log;
  }

  /**
   * Fuel efficiency (km per litre). Between two fill-ups, km = odometer difference
   * and litres = the fuel put in at the later fill-up (full-tank method).
   */
  async efficiency(ctx: Ctx, q: { vehicleId?: number; from?: string; to?: string }) {
    const qb = this.repo(ctx).qb('f').leftJoinAndSelect('f.vehicle', 'vehicle').orderBy('f.vehicleId').addOrderBy('f.odometerKm', 'ASC');
    if (q.vehicleId) qb.andWhere('f.vehicleId = :v', { v: q.vehicleId });
    if (q.from) qb.andWhere('f.filledAt >= :from', { from: q.from });
    if (q.to) qb.andWhere('f.filledAt <= :to', { to: q.to });
    const logs = await qb.getMany();

    const byVehicle = new Map<number, FuelLog[]>();
    logs.forEach((l) => byVehicle.set(l.vehicleId, [...(byVehicle.get(l.vehicleId) ?? []), l]));

    const vehicles: { vehicleId: number; registrationNumber?: string; fills: number; km: number; litres: number; totalCost: number; kmPerLitre: number | null }[] = [];
    const monthly = new Map<string, { km: number; litres: number; cost: number }>();
    for (const [vehicleId, list] of byVehicle) {
      let km = 0;
      let litres = 0;
      for (let i = 1; i < list.length; i++) {
        const dist = list[i].odometerKm - list[i - 1].odometerKm;
        if (dist <= 0) continue;
        km += dist;
        litres += list[i].litres;
        const month = String(list[i].filledAt).slice(0, 7);
        const m = monthly.get(month) ?? { km: 0, litres: 0, cost: 0 };
        m.km += dist;
        m.litres += list[i].litres;
        monthly.set(month, m);
      }
      list.forEach((l) => {
        const month = String(l.filledAt).slice(0, 7);
        const m = monthly.get(month) ?? { km: 0, litres: 0, cost: 0 };
        m.cost += l.totalCost;
        monthly.set(month, m);
      });
      vehicles.push({
        vehicleId,
        registrationNumber: list[0].vehicle?.registrationNumber,
        fills: list.length,
        km,
        litres: Math.round(litres * 100) / 100,
        totalCost: list.reduce((s, l) => s + l.totalCost, 0),
        kmPerLitre: litres > 0 ? Math.round((km / litres) * 100) / 100 : null,
      });
    }
    return {
      vehicles: vehicles.sort((a, b) => (b.kmPerLitre ?? 0) - (a.kmPerLitre ?? 0)),
      monthly: [...monthly.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, m]) => ({ month, ...m, kmPerLitre: m.litres > 0 ? Math.round((m.km / m.litres) * 100) / 100 : null })),
    };
  }
}
export const fuelService = new FuelService();

// ===================================================================
// Suppliers
// ===================================================================
export const supplierService = new CrudService<Supplier>(Supplier, {
  name: 'Supplier',
  alias: 's',
  searchFields: ['s.name', 's.phone', 's.address', 's.email'],
  filterFields: ['type', 'isActive'],
  sortFields: { name: 's.name', type: 's.type', createdAt: 's.createdAt' },
  defaultSort: ['s.name', 'ASC'],
});

// ===================================================================
// Maintenance (repair requests, services, records)
// ===================================================================
class MaintenanceService extends CrudService<Maintenance> {
  constructor() {
    super(Maintenance, {
      name: 'Maintenance',
      alias: 'm',
      relations: ['vehicle', 'supplier'],
      searchFields: ['m.title', 'm.description', 'vehicle.registrationNumber', 'supplier.name'],
      filterFields: ['status', 'type', 'priority', 'vehicleId', 'assignedToId'],
      sortFields: { scheduledDate: 'm.scheduledDate', status: 'm.status', priority: 'm.priority', cost: 'm.cost', createdAt: 'm.createdAt' },
      defaultSort: ['m.createdAt', 'DESC'],
      dateField: 'm.createdAt',
    });
  }

  protected baseQuery(ctx: Ctx) {
    return super
      .baseQuery(ctx)
      .leftJoin('m.requestedBy', 'requestedBy')
      .addSelect(['requestedBy.id', 'requestedBy.name'])
      .leftJoin('m.assignedTo', 'assignedTo')
      .addSelect(['assignedTo.id', 'assignedTo.name']);
  }

  protected restrict(qb: SelectQueryBuilder<Maintenance>, ctx: Ctx) {
    if (isDriver(ctx)) qb.andWhere('m.requestedById = :me', { me: ctx.userId });
  }

  private async check(ctx: Ctx, input: Partial<z.infer<typeof maintenanceSchema>>) {
    if (input.vehicleId && !(await scoped(Vehicle, ctx.companyId).findOne({ id: input.vehicleId }))) throw new NotFoundError('Vehicle');
    if (input.supplierId && !(await scoped(Supplier, ctx.companyId).findOne({ id: input.supplierId }))) throw new NotFoundError('Supplier');
    if (input.assignedToId && !(await scoped(User, ctx.companyId).findOne({ id: input.assignedToId }))) throw new NotFoundError('User');
  }

  /** Drivers and managers raise requests; maintenance staff get notified. */
  async createRecord(ctx: Ctx, input: z.infer<typeof maintenanceSchema>) {
    await this.check(ctx, input);
    let data: Partial<Maintenance> = { ...input, requestedById: ctx.userId, status: MaintenanceStatus.REQUESTED };
    if (isDriver(ctx)) {
      // A driver can only report a problem; cost/schedule are set by the workshop
      data = { vehicleId: input.vehicleId, type: MaintenanceType.REPAIR, title: input.title, description: input.description ?? null, priority: input.priority, requestedById: ctx.userId, status: MaintenanceStatus.REQUESTED };
    } else if (input.scheduledDate) {
      data.status = MaintenanceStatus.SCHEDULED;
    }
    const rec = await this.create(ctx, data);
    await notificationService.notifyRoles(ctx.companyId, [RoleName.MAINTENANCE_STAFF], {
      type: NotificationType.MAINTENANCE_REQUEST,
      title: `${rec.status === MaintenanceStatus.SCHEDULED ? 'Service scheduled' : 'Repair request'}: ${rec.vehicle?.registrationNumber ?? ''}`,
      message: `${rec.title} (${rec.priority} priority) raised by ${ctx.name}.`,
      link: '/maintenance',
    });
    return rec;
  }

  async updateRecord(ctx: Ctx, id: number, input: Partial<z.infer<typeof maintenanceSchema>>) {
    await this.check(ctx, input);
    const current = await this.load(ctx, id);
    if ([MaintenanceStatus.COMPLETED, MaintenanceStatus.CANCELLED].includes(current.status)) {
      throw new BusinessRuleError('Closed maintenance records cannot be edited');
    }
    return this.update(ctx, id, input);
  }

  /**
   * Status flow: requested -> scheduled -> in_progress -> completed (or cancelled).
   * in_progress puts the vehicle in "maintenance" (blocks dispatch);
   * completed returns it to "available" and records the service.
   */
  async changeStatus(ctx: Ctx, id: number, input: z.infer<typeof maintenanceStatusSchema>) {
    const result = await AppDataSource.transaction(async (mgr) => {
      const rec = await mgr.getRepository(Maintenance).findOne({ where: { id, companyId: ctx.companyId } });
      if (!rec) throw new NotFoundError('Maintenance record');
      if (!MAINTENANCE_TRANSITIONS[rec.status].includes(input.status)) {
        throw new BusinessRuleError(`Cannot change maintenance from "${rec.status}" to "${input.status}"`);
      }
      const vehicleRepo = mgr.getRepository(Vehicle);
      const vehicle = await vehicleRepo.findOneOrFail({ where: { id: rec.vehicleId } });
      const before = { ...rec };

      if (input.scheduledDate !== undefined) rec.scheduledDate = input.scheduledDate ?? null;
      if (input.cost !== undefined) rec.cost = input.cost;
      if (input.odometerKm !== undefined) rec.odometerKm = input.odometerKm ?? null;
      if (input.notes !== undefined) rec.notes = input.notes ?? null;

      if (input.status === MaintenanceStatus.SCHEDULED && !rec.scheduledDate) throw new BusinessRuleError('Pick a scheduled date');

      if (input.status === MaintenanceStatus.IN_PROGRESS) {
        if (vehicle.status === VehicleStatus.ON_TRIP) throw new BusinessRuleError('Vehicle is on a trip. Start the work after it returns.');
        const activeTrips = await mgr.getRepository(Trip).count({ where: { vehicleId: vehicle.id, status: In(ACTIVE_TRIP_STATUSES) } });
        if (activeTrips) throw new BusinessRuleError('Vehicle is assigned to an upcoming trip. Reassign that trip first.');
        vehicle.status = VehicleStatus.MAINTENANCE;
        rec.assignedToId = rec.assignedToId ?? (ctx.role === RoleName.MAINTENANCE_STAFF ? ctx.userId : null);
      }

      if (input.status === MaintenanceStatus.COMPLETED) {
        rec.completedDate = input.completedDate ?? today();
        rec.odometerKm = rec.odometerKm ?? vehicle.odometerKm;
        // Back on the road unless another job is still open on this vehicle
        const otherOpen = await mgr.getRepository(Maintenance).count({ where: { vehicleId: vehicle.id, status: MaintenanceStatus.IN_PROGRESS } });
        if (otherOpen <= 1) vehicle.status = VehicleStatus.AVAILABLE;
        if ([MaintenanceType.SERVICE, MaintenanceType.OIL_CHANGE].includes(rec.type)) {
          vehicle.lastServiceDate = rec.completedDate;
          vehicle.lastServiceOdometerKm = rec.odometerKm ?? vehicle.odometerKm;
        }
        if (rec.odometerKm && rec.odometerKm > vehicle.odometerKm) vehicle.odometerKm = rec.odometerKm;
      }

      if (input.status === MaintenanceStatus.CANCELLED && vehicle.status === VehicleStatus.MAINTENANCE && before.status === MaintenanceStatus.IN_PROGRESS) {
        vehicle.status = VehicleStatus.AVAILABLE;
      }

      rec.status = input.status;
      await mgr.getRepository(Maintenance).save(rec);
      await vehicleRepo.save(vehicle);
      return { rec, before };
    });
    await auditService.log(ctx, 'status_change', 'Maintenance', id, result.before, result.rec);
    if (result.rec.requestedById && result.rec.requestedById !== ctx.userId) {
      await notificationService.notifyUser(ctx.companyId, result.rec.requestedById, {
        type: NotificationType.MAINTENANCE_REQUEST,
        title: `Maintenance ${input.status.replace('_', ' ')}`,
        message: `"${result.rec.title}" is now ${input.status.replace('_', ' ')}.`,
        link: '/maintenance',
      });
    }
    return this.get(ctx, id);
  }

  /** Next-service reminders: vehicles due within 15 days or 1,000 km. */
  async dueList(ctx: Ctx) {
    const vehicles = await scoped(Vehicle, ctx.companyId).find({}, ['vehicleType']);
    return vehicles
      .map((v) => ({ id: v.id, registrationNumber: v.registrationNumber, status: v.status, odometerKm: v.odometerKm, vehicleType: v.vehicleType?.name, service: serviceInfo(v) }))
      .filter((v) => v.service.isDueSoon)
      .sort((a, b) => a.service.kmLeft - b.service.kmLeft);
  }
}
export const maintenanceService = new MaintenanceService();
