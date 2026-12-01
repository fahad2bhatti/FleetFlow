import { Router } from 'express';
import { z } from 'zod';
import { expenseService, fuelService, maintenanceService, supplierService } from '../application/services/operations.service';
import {
  expenseReviewSchema, expenseSchema, fuelLogSchema, maintenanceSchema, maintenanceStatusSchema, maintenanceUpdateSchema, supplierSchema,
} from '../application/dtos/schemas';
import { ctxOf } from '../infra/middleware/authenticate';
import { permit } from '../infra/middleware/authorize';
import { validate } from '../infra/middleware/validate';
import { asyncHandler, ok } from '../infra/utils/http';
import { byId, crudRoutes, idOf } from './helpers';

/** Expenses, fuel logs, suppliers, maintenance. */
export const financeRouter = Router();

// ---------- expenses ----------
const bulkSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1).max(100),
  status: z.enum(['approved', 'rejected']),
  rejectionReason: z.string().max(255).optional(),
});

financeRouter.post('/expenses/review-bulk', permit('expenses', 'approve'), validate({ body: bulkSchema }), asyncHandler(async (req, res) => {
  const b = req.body as z.infer<typeof bulkSchema>;
  ok(res, await expenseService.reviewMany(ctxOf(req), b.ids, b.status, b.rejectionReason), { message: `${b.ids.length} expenses ${b.status}` });
}));

financeRouter.patch('/expenses/:id/review', permit('expenses', 'approve'), byId, validate({ body: expenseReviewSchema }), asyncHandler(async (req, res) => {
  ok(res, await expenseService.review(ctxOf(req), idOf(req), req.body));
}));

crudRoutes(financeRouter, '/expenses', 'expenses', {
  list: (ctx, q) => expenseService.listExpenses(ctx, q),
  get: (ctx, id) => expenseService.get(ctx, id),
  create: (ctx, body) => expenseService.createExpense(ctx, body),
  update: (ctx, id, body) => expenseService.updateExpense(ctx, id, body),
  remove: (ctx, id) => expenseService.removeExpense(ctx, id),
}, { create: expenseSchema, update: expenseSchema.partial() });

// ---------- fuel ----------
const effSchema = z.object({ vehicleId: z.coerce.number().int().positive().optional(), from: z.string().optional(), to: z.string().optional() });

financeRouter.get('/fuel-logs/efficiency', permit('fuelLogs', 'view'), validate({ query: effSchema }), asyncHandler(async (req, res) => {
  ok(res, await fuelService.efficiency(ctxOf(req), req.query as unknown as z.infer<typeof effSchema>));
}));

crudRoutes(financeRouter, '/fuel-logs', 'fuelLogs', {
  list: (ctx, q) => fuelService.list(ctx, q),
  get: (ctx, id) => fuelService.get(ctx, id),
  create: (ctx, body) => fuelService.createLog(ctx, body),
  update: (ctx, id, body) => fuelService.updateLog(ctx, id, body),
  remove: (ctx, id) => fuelService.remove(ctx, id),
}, { create: fuelLogSchema, update: fuelLogSchema.partial() });

// ---------- suppliers ----------
crudRoutes(financeRouter, '/suppliers', 'suppliers', {
  list: (ctx, q) => supplierService.list(ctx, q),
  get: (ctx, id) => supplierService.get(ctx, id),
  create: (ctx, body) => supplierService.create(ctx, body),
  update: (ctx, id, body) => supplierService.update(ctx, id, body),
  remove: (ctx, id) => supplierService.remove(ctx, id),
}, { create: supplierSchema, update: supplierSchema.partial() });

// ---------- maintenance ----------
financeRouter.get('/maintenance/due', permit('maintenance', 'view'), asyncHandler(async (req, res) => {
  ok(res, await maintenanceService.dueList(ctxOf(req)));
}));

financeRouter.patch('/maintenance/:id/status', permit('maintenance', 'status'), byId, validate({ body: maintenanceStatusSchema }), asyncHandler(async (req, res) => {
  ok(res, await maintenanceService.changeStatus(ctxOf(req), idOf(req), req.body));
}));

crudRoutes(financeRouter, '/maintenance', 'maintenance', {
  list: (ctx, q) => maintenanceService.list(ctx, q),
  get: (ctx, id) => maintenanceService.get(ctx, id),
  create: (ctx, body) => maintenanceService.createRecord(ctx, body),
  update: (ctx, id, body) => maintenanceService.updateRecord(ctx, id, body),
  remove: (ctx, id) => maintenanceService.remove(ctx, id),
}, { create: maintenanceSchema, update: maintenanceUpdateSchema });
