import { EntityManager, In, MoreThanOrEqual, Not } from 'typeorm';
import { AppDataSource } from '../../infra/database/data-source';
import { Driver, Trip, Vehicle } from '../../domain/entities';
import { ACTIVE_TRIP_STATUSES, DriverStatus, TripStatus, VehicleStatus } from '../../domain/enums';
import { BusinessRuleError, NotFoundError } from '../../domain/errors';
import { daysUntil, isLicenseValid } from '../../domain/tripRules';
import { Ctx } from '../common/context';

/**
 * Dispatch rules (all checked again on the server before an assignment is saved):
 *  1. Vehicle must be "available" (not in maintenance, not on a trip).
 *  2. Vehicle must not already be assigned to another active trip.
 *  3. Vehicle capacity must fit the cargo, and match the requested type.
 *  4. Driver must be "available" and have no other active trip.
 *  5. Driver licence must be valid on the trip date.
 */
export function vehicleProblems(v: Vehicle, trip: Trip, busyVehicleIds: Set<number>): string[] {
  const p: string[] = [];
  if (v.status === VehicleStatus.MAINTENANCE) p.push('Vehicle is in maintenance');
  if (v.status === VehicleStatus.ON_TRIP) p.push('Vehicle is already on a trip');
  if (busyVehicleIds.has(v.id)) p.push('Vehicle is assigned to another active trip');
  if (trip.requiredVehicleTypeId && v.vehicleTypeId !== trip.requiredVehicleTypeId) p.push('Vehicle type does not match the order');
  const capacity = v.vehicleType?.capacityKg ?? 0;
  if (capacity > 0 && trip.cargoWeightKg > capacity) p.push(`Cargo ${trip.cargoWeightKg} kg is more than capacity ${capacity} kg`);
  return p;
}

export function driverProblems(d: Driver, trip: Trip, busyDriverIds: Set<number>): string[] {
  const p: string[] = [];
  if (d.status === DriverStatus.OFF_DUTY) p.push('Driver is off duty');
  if (d.status === DriverStatus.ON_TRIP) p.push('Driver is already on a trip');
  if (busyDriverIds.has(d.id)) p.push('Driver already has an active trip');
  if (!isLicenseValid(d.licenseExpiry, new Date(trip.scheduledAt ?? Date.now()))) p.push('Driver licence has expired');
  return p;
}

/** Vehicles / drivers already tied to an active trip (other than this one). */
async function busySets(m: EntityManager, companyId: number, exceptTripId?: number) {
  const active = await m.getRepository(Trip).find({
    select: ['id', 'vehicleId', 'driverId'],
    where: { companyId, status: In(ACTIVE_TRIP_STATUSES), ...(exceptTripId ? { id: Not(exceptTripId) } : {}) },
  });
  return {
    vehicles: new Set(active.map((t) => t.vehicleId).filter((x): x is number => !!x)),
    drivers: new Set(active.map((t) => t.driverId).filter((x): x is number => !!x)),
  };
}

export const assignmentService = {
  /** Throws a clear error if the pair breaks any dispatch rule. Used inside the assign transaction. */
  async assertAssignable(m: EntityManager, ctx: Ctx, trip: Trip, vehicleId: number, driverId: number) {
    const vehicle = await m.getRepository(Vehicle).findOne({ where: { id: vehicleId, companyId: ctx.companyId }, relations: ['vehicleType'] });
    if (!vehicle) throw new NotFoundError('Vehicle');
    const driver = await m.getRepository(Driver).findOne({ where: { id: driverId, companyId: ctx.companyId } });
    if (!driver) throw new NotFoundError('Driver');

    const busy = await busySets(m, ctx.companyId, trip.id);
    const problems = [...vehicleProblems(vehicle, trip, busy.vehicles), ...driverProblems(driver, trip, busy.drivers)];
    if (problems.length) throw new BusinessRuleError(problems.join('. '));
    return { vehicle, driver };
  },

  /**
   * Smart assignment: ranks every vehicle and driver for a trip.
   * Eligible ones come first; among them, fewer trips in the last 30 days wins
   * (spreads work fairly), then the smallest vehicle that fits the cargo.
   */
  async suggestions(ctx: Ctx, tripId: number) {
    const m = AppDataSource.manager;
    const trip = await m.getRepository(Trip).findOne({ where: { id: tripId, companyId: ctx.companyId } });
    if (!trip) throw new NotFoundError('Trip');

    const [vehicles, drivers, busy] = await Promise.all([
      m.getRepository(Vehicle).find({ where: { companyId: ctx.companyId }, relations: ['vehicleType'] }),
      m.getRepository(Driver).find({ where: { companyId: ctx.companyId } }),
      busySets(m, ctx.companyId, trip.id),
    ]);

    const since = new Date(Date.now() - 30 * 86_400_000);
    const recent = await m.getRepository(Trip).find({
      select: ['id', 'vehicleId', 'driverId'],
      where: { companyId: ctx.companyId, scheduledAt: MoreThanOrEqual(since), status: Not(TripStatus.CANCELLED) },
    });
    const countBy = (key: 'vehicleId' | 'driverId') => {
      const map = new Map<number, number>();
      recent.forEach((t) => t[key] && map.set(t[key]!, (map.get(t[key]!) ?? 0) + 1));
      return map;
    };
    const vCount = countBy('vehicleId');
    const dCount = countBy('driverId');

    const rankedVehicles = vehicles
      .map((v) => {
        const problems = vehicleProblems(v, trip, busy.vehicles);
        const recentTrips = vCount.get(v.id) ?? 0;
        const spare = (v.vehicleType?.capacityKg ?? 0) - trip.cargoWeightKg;
        // Lower score = better. Problems push a vehicle to the bottom.
        const score = problems.length * 1000 + recentTrips * 10 + Math.max(0, spare) / 1000;
        return {
          id: v.id,
          registrationNumber: v.registrationNumber,
          label: `${v.registrationNumber} · ${v.brand} ${v.model}`,
          vehicleType: v.vehicleType?.name,
          capacityKg: v.vehicleType?.capacityKg ?? 0,
          status: v.status,
          recentTrips,
          eligible: problems.length === 0,
          reasons: problems,
          score,
        };
      })
      .sort((a, b) => a.score - b.score);

    const rankedDrivers = drivers
      .map((d) => {
        const problems = driverProblems(d, trip, busy.drivers);
        const recentTrips = dCount.get(d.id) ?? 0;
        const score = problems.length * 1000 + recentTrips * 10;
        return {
          id: d.id,
          fullName: d.fullName,
          phone: d.phone,
          status: d.status,
          licenseExpiry: d.licenseExpiry,
          licenseDaysLeft: daysUntil(d.licenseExpiry),
          assignedVehicleId: d.assignedVehicleId,
          recentTrips,
          eligible: problems.length === 0,
          reasons: problems,
          score,
        };
      })
      .sort((a, b) => a.score - b.score);

    const okVehicles = rankedVehicles.filter((v) => v.eligible);
    const okDrivers = rankedDrivers.filter((d) => d.eligible);
    // Prefer a driver whose regular vehicle is the best vehicle
    let best: { vehicleId: number; driverId: number } | null = null;
    if (okVehicles.length && okDrivers.length) {
      const pair = okVehicles.slice(0, 3).flatMap((v) => okDrivers.filter((d) => d.assignedVehicleId === v.id).map((d) => ({ v, d })))[0];
      best = pair ? { vehicleId: pair.v.id, driverId: pair.d.id } : { vehicleId: okVehicles[0].id, driverId: okDrivers[0].id };
    }

    return { tripId: trip.id, best, vehicles: rankedVehicles, drivers: rankedDrivers };
  },
};
