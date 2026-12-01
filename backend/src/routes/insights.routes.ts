import { Router } from 'express';
import { z } from 'zod';
import { dashboardService, reportService } from '../application/services/insights.service';
import { notificationService } from '../application/services/notification.service';
import { ctxOf } from '../infra/middleware/authenticate';
import { permit } from '../infra/middleware/authorize';
import { validate } from '../infra/middleware/validate';
import { asyncHandler, ok, sendCsv } from '../infra/utils/http';
import { BadRequestError } from '../domain/errors';
import { byId, idOf, listQ, q } from './helpers';

/** Dashboard, reports (JSON or CSV) and notifications. */
export const insightsRouter = Router();

insightsRouter.get('/dashboard', permit('dashboard', 'view'), asyncHandler(async (req, res) => {
  ok(res, await dashboardService.get(ctxOf(req)));
}));

// ---------- reports ----------
const reportQuery = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  format: z.enum(['json', 'csv']).default('json'),
});

const REPORTS: Record<string, (companyId: number, r: { from?: string; to?: string }) => Promise<unknown>> = {
  revenue: (c, r) => reportService.revenue(c, r),
  fuel: (c, r) => reportService.fuel(c, r),
  utilization: (c, r) => reportService.utilization(c, r),
  drivers: (c) => reportService.drivers(c),
  maintenance: (c, r) => reportService.maintenance(c, r),
  'trip-profit': (c, r) => reportService.tripProfit(c, r),
  'vehicle-cost': (c, r) => reportService.vehicleCost(c, r),
};

/** GET /reports/revenue?from=2026-01-01&to=2026-06-30&format=csv */
insightsRouter.get('/reports/:type', permit('reports', 'view'), validate({ query: reportQuery }), asyncHandler(async (req, res) => {
  const fn = REPORTS[req.params.type];
  if (!fn) throw new BadRequestError(`Unknown report. Use one of: ${Object.keys(REPORTS).join(', ')}`);
  const query = req.query as unknown as z.infer<typeof reportQuery>;
  const data = await fn(ctxOf(req).companyId, query);
  if (query.format === 'csv') {
    // Reports with sub-tables export their main table
    const rows = Array.isArray(data) ? data : ((data as Record<string, unknown>).byVehicle as Record<string, unknown>[]) ?? [];
    return sendCsv(res, `fleetflow-${req.params.type}-${new Date().toISOString().slice(0, 10)}.csv`, rows as Record<string, unknown>[]);
  }
  ok(res, data);
}));

// ---------- notifications (each user sees only their own) ----------
insightsRouter.get('/notifications', listQ, asyncHandler(async (req, res) => {
  const { data, meta, unread } = await notificationService.list(ctxOf(req), q(req));
  ok(res, data, { meta, unread });
}));

insightsRouter.get('/notifications/unread-count', asyncHandler(async (req, res) => {
  ok(res, { unread: await notificationService.unreadCount(ctxOf(req)) });
}));

insightsRouter.patch('/notifications/read-all', asyncHandler(async (req, res) => {
  await notificationService.markAllRead(ctxOf(req));
  ok(res, null, { message: 'All marked as read' });
}));

insightsRouter.patch('/notifications/:id/read', byId, asyncHandler(async (req, res) => {
  ok(res, await notificationService.markRead(ctxOf(req), idOf(req)));
}));

insightsRouter.delete('/notifications/:id', byId, asyncHandler(async (req, res) => {
  await notificationService.remove(ctxOf(req), idOf(req));
  ok(res, null, { message: 'Deleted' });
}));
