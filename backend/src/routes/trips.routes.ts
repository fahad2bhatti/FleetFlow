import { Router } from 'express';
import { z } from 'zod';
import { tripService } from '../application/services/trip.service';
import { assignmentService } from '../application/services/assignment.service';
import { deliveryService } from '../application/services/operations.service';
import {
  assignSchema, deliverySchema, locationSchema, tripCreateSchema, tripStatusSchema, tripUpdateSchema,
} from '../application/dtos/schemas';
import { ctxOf } from '../infra/middleware/authenticate';
import { permit } from '../infra/middleware/authorize';
import { validate } from '../infra/middleware/validate';
import { asyncHandler, ok } from '../infra/utils/http';
import { byId, crudRoutes, idOf } from './helpers';

/** Trips (dispatch) and deliveries. */
export const tripsRouter = Router();

// Smart assignment: ranked vehicles + drivers for this trip
tripsRouter.get('/trips/:id/suggestions', permit('trips', 'assign'), byId, asyncHandler(async (req, res) => {
  ok(res, await assignmentService.suggestions(ctxOf(req), idOf(req)));
}));

tripsRouter.post('/trips/:id/assign', permit('trips', 'assign'), byId, validate({ body: assignSchema }), asyncHandler(async (req, res) => {
  ok(res, await tripService.assign(ctxOf(req), idOf(req), req.body), { message: 'Trip assigned' });
}));

tripsRouter.patch('/trips/:id/status', permit('trips', 'status'), byId, validate({ body: tripStatusSchema }), asyncHandler(async (req, res) => {
  ok(res, await tripService.changeStatus(ctxOf(req), idOf(req), req.body), { message: 'Status updated' });
}));

tripsRouter.patch('/trips/:id/location', permit('trips', 'status'), byId, validate({ body: locationSchema }), asyncHandler(async (req, res) => {
  ok(res, await tripService.updateLocation(ctxOf(req), idOf(req), (req.body as z.infer<typeof locationSchema>).currentLocation));
}));

// Trip report (same data as the detail page; the frontend prints it)
tripsRouter.get('/trips/:id/report', permit('trips', 'view'), byId, asyncHandler(async (req, res) => {
  ok(res, await tripService.detail(ctxOf(req), idOf(req)));
}));

crudRoutes(tripsRouter, '/trips', 'trips', {
  list: (ctx, q) => tripService.listTrips(ctx, q),
  get: (ctx, id) => tripService.detail(ctx, id),
  create: (ctx, body) => tripService.createTrip(ctx, body),
  update: (ctx, id, body) => tripService.updateTrip(ctx, id, body),
  remove: (ctx, id) => tripService.removeTrip(ctx, id),
}, { create: tripCreateSchema, update: tripUpdateSchema });

crudRoutes(tripsRouter, '/deliveries', 'deliveries', {
  list: (ctx, q) => deliveryService.list(ctx, q),
  get: (ctx, id) => deliveryService.get(ctx, id),
  create: (ctx, body) => deliveryService.createDelivery(ctx, body),
  update: (ctx, id, body) => deliveryService.updateDelivery(ctx, id, body),
  remove: (ctx, id) => deliveryService.remove(ctx, id),
}, { create: deliverySchema, update: deliverySchema.partial() });
