import { Router } from 'express';
import { companyService, userService } from '../application/services/admin.service';
import { auditService } from '../application/services/audit.service';
import { alertService } from '../application/services/insights.service';
import { companySchema, userCreateSchema, userUpdateSchema } from '../application/dtos/schemas';
import { ctxOf } from '../infra/middleware/authenticate';
import { authorize, permit } from '../infra/middleware/authorize';
import { asyncHandler, ok } from '../infra/utils/http';
import { RoleName } from '../domain/enums';
import { crudRoutes, listQ, q } from './helpers';

/** Super Admin area: companies, users, roles, audit log, manual alert run. */
export const adminRouter = Router();

crudRoutes(adminRouter, '/companies', 'companies', {
  list: (_ctx, query) => companyService.list(query),
  get: (_ctx, id) => companyService.get(id),
  create: (ctx, body) => companyService.create(ctx, body),
  update: (ctx, id, body) => companyService.update(ctx, id, body),
  remove: (ctx, id) => companyService.remove(ctx, id),
}, { create: companySchema, update: companySchema.partial() });

adminRouter.get('/roles', permit('users', 'view'), asyncHandler(async (_req, res) => ok(res, await userService.roles())));

crudRoutes(adminRouter, '/users', 'users', {
  list: (ctx, query) => userService.list(ctx, query),
  get: (ctx, id) => userService.get(ctx, id),
  create: (ctx, body) => userService.create(ctx, body),
  update: (ctx, id, body) => userService.update(ctx, id, body),
  remove: (ctx, id) => userService.remove(ctx, id),
}, { create: userCreateSchema, update: userUpdateSchema });

adminRouter.get('/audit-logs', permit('auditLogs', 'view'), listQ, asyncHandler(async (req, res) => {
  const { data, meta } = await auditService.list(ctxOf(req), q(req));
  ok(res, data, { meta });
}));

adminRouter.get('/audit-logs/:entity/:entityId', permit('auditLogs', 'view'), asyncHandler(async (req, res) => {
  ok(res, await auditService.timeline(ctxOf(req), req.params.entity, Number(req.params.entityId)));
}));

adminRouter.get('/alerts', permit('dashboard', 'view'), asyncHandler(async (req, res) => ok(res, await alertService.upcoming(ctxOf(req)))));

adminRouter.post('/alerts/run', authorize(RoleName.SUPER_ADMIN, RoleName.FLEET_MANAGER), asyncHandler(async (_req, res) => {
  ok(res, await alertService.runDaily(), { message: 'Alert job finished' });
}));
