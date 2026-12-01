import { z } from 'zod';
import { SelectQueryBuilder } from 'typeorm';
import { AppDataSource } from '../../infra/database/data-source';
import { scoped } from '../../infra/repositories/scoped';
import { Delivery, Driver, Expense, Trip, Vehicle, VehicleType } from '../../domain/entities';
import {
  ACTIVE_TRIP_STATUSES, DeliveryStatus, DriverStatus, ExpenseStatus, ExpenseType, NotificationType, RoleName, TripStatus, VehicleStatus,
} from '../../domain/enums';
import { BusinessRuleError, ForbiddenError, NotFoundError } from '../../domain/errors';
import { canTransition, DRIVER_ALLOWED_STATUSES } from '../../domain/tripRules';
import { CrudService } from '../common/CrudService';
import { Ctx } from '../common/context';
import { ListQuery } from '../common/listQuery';
import { assignSchema, tripCreateSchema, tripStatusSchema, tripUpdateSchema } from '../dtos/schemas';
import { assignmentService } from './assignment.service';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';

/** Trip cost calculator: approved expenses by category, total cost and profit. */
export function costSummary(revenue: number, expenses: Expense[]) {
  const byType: Record<ExpenseType, number> = { fuel: 0, toll: 0, driver_allowance: 0, repair: 0, other: 0 };
  let pending = 0;
  for (const e of expenses) {
    if (e.status === ExpenseStatus.APPROVED) byType[e.type] += e.amount;
    if (e.status === ExpenseStatus.PENDING) pending += e.amount;
  }
  const totalCost = Object.values(byType).reduce((s, v) => s + v, 0);
  const profit = revenue - totalCost;
  return {
    revenue,
    byType,
    totalCost,
    pendingAmount: pending,
    profit,
    margin: revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0,
  };
}

/** -1 matches nothing: a driver user without a driver profile sees no trips. */
const ownDriver = (ctx: Ctx) => ctx.driverId ?? -1;

class TripService extends CrudService<Trip> {
  constructor() {
    super(Trip, {
      name: 'Trip',
      alias: 't',
      relations: ['vehicle', 'driver', 'requiredVehicleType'],
      searchFields: ['t.tripNumber', 't.origin', 't.destination', 't.cargoDescription', 'vehicle.registrationNumber', 'driver.fullName'],
      filterFields: ['status', 'vehicleId', 'driverId'],
      sortFields: {
        tripNumber: 't.tripNumber',
        scheduledAt: 't.scheduledAt',
        status: 't.status',
        revenue: 't.revenue',
        distanceKm: 't.distanceKm',
        createdAt: 't.createdAt',
      },
      defaultSort: ['t.scheduledAt', 'DESC'],
      dateField: 't.scheduledAt',
    });
  }

  /** Drivers only ever see their own trips. */
  protected restrict(qb: SelectQueryBuilder<Trip>, ctx: Ctx): void {
    if (ctx.role === RoleName.DRIVER) qb.andWhere('t.driverId = :ownDriver', { ownDriver: ownDriver(ctx) });
  }

  async listTrips(ctx: Ctx, q: ListQuery) {
    return this.list(ctx, q, (qb) => {
      if (q.active === 'true') qb.andWhere('t.status IN (:...act)', { act: ACTIVE_TRIP_STATUSES });
    });
  }

  /** Next number like TR-1021 (per company). */
  private async nextNumber(companyId: number) {
    const row = await AppDataSource.getRepository(Trip)
      .createQueryBuilder('t')
      .select(`COALESCE(MAX(CAST(SUBSTRING(t.tripNumber FROM 4) AS INT)), 1000)`, 'max')
      .where('t.companyId = :c', { c: companyId })
      .getRawOne<{ max: string }>();
    return `TR-${Number(row?.max ?? 1000) + 1}`;
  }

  /** Step 1 of the workflow: the manager creates a delivery order (status: pending). */
  async createTrip(ctx: Ctx, input: z.infer<typeof tripCreateSchema>) {
    if (input.requiredVehicleTypeId && !(await scoped(VehicleType, ctx.companyId).findOne({ id: input.requiredVehicleTypeId }))) {
      throw new NotFoundError('Vehicle type');
    }
    if (input.expectedDeliveryAt && input.expectedDeliveryAt < input.scheduledAt) {
      throw new BusinessRuleError('Expected delivery time must be after the departure time');
    }
    const { delivery, ...data } = input;
    const saved = await AppDataSource.transaction(async (m) => {
      const trip = await m.getRepository(Trip).save(
        m.getRepository(Trip).create({
          ...data,
          companyId: ctx.companyId,
          tripNumber: await this.nextNumber(ctx.companyId),
          status: TripStatus.PENDING,
          createdById: ctx.userId,
        }),
      );
      if (delivery) {
        await m.getRepository(Delivery).save(
          m.getRepository(Delivery).create({ ...delivery, weightKg: delivery.weightKg || data.cargoWeightKg, tripId: trip.id, companyId: ctx.companyId }),
        );
      }
      return trip;
    });
    await auditService.log(ctx, 'create', 'Trip', saved.id, null, saved);
    await notificationService.notifyRoles(ctx.companyId, [RoleName.DISPATCHER], {
      type: NotificationType.TRIP_STATUS,
      title: `New order ${saved.tripNumber}`,
      message: `${saved.origin} → ${saved.destination} needs a vehicle and driver.`,
      link: `/trips/${saved.id}`,
    });
    return this.detail(ctx, saved.id);
  }

  async updateTrip(ctx: Ctx, id: number, input: z.infer<typeof tripUpdateSchema>) {
    const trip = await this.load(ctx, id);
    if (![TripStatus.PENDING, TripStatus.ASSIGNED].includes(trip.status)) {
      throw new BusinessRuleError('Only pending or assigned trips can be edited');
    }
    return this.update(ctx, id, input);
  }

  async removeTrip(ctx: Ctx, id: number) {
    const trip = await this.load(ctx, id);
    if (![TripStatus.PENDING, TripStatus.CANCELLED].includes(trip.status)) {
      throw new BusinessRuleError('Only pending or cancelled trips can be deleted. Cancel it first.');
    }
    return this.remove(ctx, id);
  }

  /** Step 2 + 3: dispatcher picks a truck and a driver (rules checked inside a transaction). */
  async assign(ctx: Ctx, id: number, input: z.infer<typeof assignSchema>) {
    const result = await AppDataSource.transaction(async (m) => {
      const trip = await m.getRepository(Trip).findOne({ where: { id, companyId: ctx.companyId }, lock: { mode: 'pessimistic_write' } });
      if (!trip) throw new NotFoundError('Trip');
      if (![TripStatus.PENDING, TripStatus.ASSIGNED].includes(trip.status)) {
        throw new BusinessRuleError(`A trip that is ${trip.status.replace('_', ' ')} cannot be (re)assigned`);
      }
      const { vehicle, driver } = await assignmentService.assertAssignable(m, ctx, trip, input.vehicleId, input.driverId);
      const before = { ...trip };
      trip.vehicleId = vehicle.id;
      trip.driverId = driver.id;
      trip.status = TripStatus.ASSIGNED;
      trip.assignedAt = new Date();
      await m.getRepository(Trip).save(trip);
      return { trip, before, driver, vehicle };
    });
    await auditService.log(ctx, 'assign', 'Trip', id, result.before, result.trip);
    if (result.driver.userId) {
      await notificationService.notifyUser(ctx.companyId, result.driver.userId, {
        type: NotificationType.TRIP_ASSIGNED,
        title: `New trip ${result.trip.tripNumber}`,
        message: `${result.trip.origin} → ${result.trip.destination} with ${result.vehicle.registrationNumber}. Departure ${new Date(result.trip.scheduledAt).toLocaleString('en-PK')}.`,
        link: `/trips/${id}`,
      });
    }
    return this.detail(ctx, id);
  }

  /**
   * Steps 4–6: status changes. Only valid moves are allowed (see domain/tripRules.ts),
   * and vehicle + driver statuses follow the trip automatically.
   */
  async changeStatus(ctx: Ctx, id: number, input: z.infer<typeof tripStatusSchema>) {
    const to = input.status;
    if (to === TripStatus.ASSIGNED) throw new BusinessRuleError('Use the assign action to assign a vehicle and driver');
    if (ctx.role === RoleName.DRIVER && !DRIVER_ALLOWED_STATUSES.includes(to)) {
      throw new ForbiddenError('Drivers can only start, delay or deliver their trips');
    }
    const ownDriverId = ctx.role === RoleName.DRIVER ? ownDriver(ctx) : null;

    const result = await AppDataSource.transaction(async (m) => {
      const trips = m.getRepository(Trip);
      const trip = await trips.findOne({ where: { id, companyId: ctx.companyId }, lock: { mode: 'pessimistic_write' } });
      if (!trip) throw new NotFoundError('Trip');
      if (ownDriverId !== null && trip.driverId !== ownDriverId) throw new ForbiddenError('This trip is not assigned to you');
      if (!canTransition(trip.status, to)) {
        throw new BusinessRuleError(`Cannot change a trip from "${trip.status}" to "${to}"`);
      }

      const before = { ...trip };
      const now = new Date();
      const vehicleRepo = m.getRepository(Vehicle);
      const driverRepo = m.getRepository(Driver);
      const vehicle = trip.vehicleId ? await vehicleRepo.findOne({ where: { id: trip.vehicleId } }) : null;
      const driver = trip.driverId ? await driverRepo.findOne({ where: { id: trip.driverId } }) : null;

      if (input.currentLocation) trip.currentLocation = input.currentLocation;

      switch (to) {
        case TripStatus.IN_TRANSIT:
          if (!vehicle || !driver) throw new BusinessRuleError('Assign a vehicle and driver first');
          if (before.status === TripStatus.ASSIGNED) {
            if (vehicle.status === VehicleStatus.MAINTENANCE) throw new BusinessRuleError('The vehicle went into maintenance. Reassign the trip.');
            trip.startedAt = now;
            trip.currentLocation = input.currentLocation ?? trip.origin;
          }
          trip.delayReason = before.status === TripStatus.DELAYED ? trip.delayReason : null;
          vehicle.status = VehicleStatus.ON_TRIP;
          driver.status = DriverStatus.ON_TRIP;
          break;

        case TripStatus.DELAYED:
          trip.delayReason = input.reason ?? 'Delayed on the road';
          break;

        case TripStatus.DELIVERED: {
          trip.deliveredAt = now;
          trip.currentLocation = trip.destination;
          if (vehicle) {
            vehicle.status = VehicleStatus.AVAILABLE;
            vehicle.odometerKm += Math.round(Number(trip.distanceKm) || 0);
          }
          if (driver) driver.status = DriverStatus.AVAILABLE;
          // Close any drop-offs still open
          const open = await m.getRepository(Delivery).find({ where: { tripId: trip.id, status: DeliveryStatus.PENDING } });
          for (const d of open) {
            d.status = DeliveryStatus.DELIVERED;
            d.deliveredAt = now;
            d.receivedBy = d.receivedBy ?? input.receivedBy ?? null;
            d.proofNotes = d.proofNotes ?? input.proofNotes ?? null;
          }
          if (open.length) await m.getRepository(Delivery).save(open);
          break;
        }

        case TripStatus.CANCELLED:
          trip.cancelledAt = now;
          trip.cancelReason = input.reason ?? null;
          // Free the vehicle/driver only if this trip was holding them
          if (vehicle && vehicle.status === VehicleStatus.ON_TRIP && [TripStatus.IN_TRANSIT, TripStatus.DELAYED].includes(before.status)) {
            vehicle.status = VehicleStatus.AVAILABLE;
          }
          if (driver && driver.status === DriverStatus.ON_TRIP && [TripStatus.IN_TRANSIT, TripStatus.DELAYED].includes(before.status)) {
            driver.status = DriverStatus.AVAILABLE;
          }
          break;
      }

      trip.status = to;
      await trips.save(trip);
      if (vehicle) await vehicleRepo.save(vehicle);
      if (driver) await driverRepo.save(driver);
      return { trip, before };
    });

    await auditService.log(ctx, 'status_change', 'Trip', id, result.before, result.trip);
    if ([TripStatus.DELIVERED, TripStatus.DELAYED, TripStatus.CANCELLED].includes(to)) {
      await notificationService.notifyRoles(ctx.companyId, [RoleName.FLEET_MANAGER, RoleName.DISPATCHER], {
        type: NotificationType.TRIP_STATUS,
        title: `${result.trip.tripNumber} is ${to.replace('_', ' ')}`,
        message:
          to === TripStatus.DELAYED
            ? `Reason: ${result.trip.delayReason}`
            : to === TripStatus.CANCELLED
              ? `Reason: ${result.trip.cancelReason ?? 'not given'}`
              : `${result.trip.origin} → ${result.trip.destination} delivered.`,
        link: `/trips/${id}`,
      });
    }
    return this.detail(ctx, id);
  }

  /** Driver updates where the truck is (manual location, no GPS). */
  async updateLocation(ctx: Ctx, id: number, currentLocation: string) {
    const trip = await this.get(ctx, id); // restricted for drivers
    if (![TripStatus.IN_TRANSIT, TripStatus.DELAYED].includes(trip.status)) {
      throw new BusinessRuleError('Location can only be updated while the trip is on the road');
    }
    const before = { currentLocation: trip.currentLocation };
    await AppDataSource.getRepository(Trip).update(id, { currentLocation });
    await auditService.log(ctx, 'location', 'Trip', id, before, { currentLocation });
    return this.detail(ctx, id);
  }

  /** Full trip page: trip + deliveries + expenses + costs + timeline. Also used as the trip report. */
  async detail(ctx: Ctx, id: number) {
    const trip = await this.get(ctx, id);
    const [deliveries, expenses, timeline] = await Promise.all([
      AppDataSource.getRepository(Delivery).find({ where: { tripId: id }, order: { id: 'ASC' } }),
      AppDataSource.getRepository(Expense)
        .createQueryBuilder('e')
        .leftJoin('e.submittedBy', 'submittedBy')
        .addSelect(['submittedBy.id', 'submittedBy.name'])
        .where('e.tripId = :id', { id })
        .orderBy('e.expenseDate', 'ASC')
        .getMany(),
      auditService.timeline(ctx, 'Trip', id),
    ]);
    const durationHours =
      trip.startedAt && trip.deliveredAt ? Math.round(((+new Date(trip.deliveredAt) - +new Date(trip.startedAt)) / 36e5) * 10) / 10 : null;
    const onTime = trip.deliveredAt && trip.expectedDeliveryAt ? new Date(trip.deliveredAt) <= new Date(trip.expectedDeliveryAt) : null;
    return { ...trip, deliveries, expenses, costs: costSummary(Number(trip.revenue), expenses), timeline, durationHours, onTime };
  }
}

export const tripService = new TripService();
