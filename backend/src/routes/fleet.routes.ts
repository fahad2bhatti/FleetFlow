import { Router } from 'express';
import { accidentService, driverService, vehicleService, vehicleTypeService } from '../application/services/fleet.service';
import { accidentSchema, driverSchema, vehicleSchema, vehicleTypeSchema } from '../application/dtos/schemas';
import { ctxOf } from '../infra/middleware/authenticate';
import { permit } from '../infra/middleware/authorize';
import { asyncHandler, ok } from '../infra/utils/http';
import { byId, crudRoutes, idOf } from './helpers';

/** Vehicle types, vehicles, drivers, accident records. */
export const fleetRouter = Router();

crudRoutes(fleetRouter, '/vehicle-types', 'vehicleTypes', {
  list: (ctx, q) => vehicleTypeService.listWithCounts(ctx, q),
  get: (ctx, id) => vehicleTypeService.get(ctx, id),
  create: (ctx, body) => vehicleTypeService.createType(ctx, body),
  update: (ctx, id, body) => vehicleTypeService.update(ctx, id, body),
  remove: (ctx, id) => vehicleTypeService.remove(ctx, id),
}, { create: vehicleTypeSchema, update: vehicleTypeSchema.partial() });

// Vehicle profile page (details + history + service info)
fleetRouter.get('/vehicles/:id/details', permit('vehicles', 'view'), byId, asyncHandler(async (req, res) => {
  ok(res, await vehicleService.detail(ctxOf(req), idOf(req)));
}));

crudRoutes(fleetRouter, '/vehicles', 'vehicles', {
  list: (ctx, q) => vehicleService.listVehicles(ctx, q),
  get: (ctx, id) => vehicleService.get(ctx, id),
  create: (ctx, body) => vehicleService.createVehicle(ctx, body),
  update: (ctx, id, body) => vehicleService.updateVehicle(ctx, id, body),
  remove: (ctx, id) => vehicleService.removeVehicle(ctx, id),
}, { create: vehicleSchema, update: vehicleSchema.partial() });

// Driver profile + performance
fleetRouter.get('/drivers/:id/details', permit('drivers', 'view'), byId, asyncHandler(async (req, res) => {
  ok(res, await driverService.detail(ctxOf(req), idOf(req)));
}));

crudRoutes(fleetRouter, '/drivers', 'drivers', {
  list: (ctx, q) => driverService.listDrivers(ctx, q),
  get: (ctx, id) => driverService.get(ctx, id),
  create: (ctx, body) => driverService.createDriver(ctx, body),
  update: (ctx, id, body) => driverService.updateDriver(ctx, id, body),
  remove: (ctx, id) => driverService.removeDriver(ctx, id),
}, { create: driverSchema, update: driverSchema.partial() });

crudRoutes(fleetRouter, '/accidents', 'accidents', {
  list: (ctx, q) => accidentService.list(ctx, q),
  get: (ctx, id) => accidentService.get(ctx, id),
  create: (ctx, body) => accidentService.createAccident(ctx, body),
  update: (ctx, id, body) => accidentService.updateAccident(ctx, id, body),
  remove: (ctx, id) => accidentService.remove(ctx, id),
}, { create: accidentSchema, update: accidentSchema.partial() });
