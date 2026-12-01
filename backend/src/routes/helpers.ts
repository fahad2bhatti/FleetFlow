import { Request, Response, Router } from 'express';
import { ZodTypeAny } from 'zod';
import { ctxOf } from '../infra/middleware/authenticate';
import { permit } from '../infra/middleware/authorize';
import { validate } from '../infra/middleware/validate';
import { asyncHandler, created, ok } from '../infra/utils/http';
import { idParam } from '../application/dtos/schemas';
import { listQuerySchema, ListQuery } from '../application/common/listQuery';
import { Ctx } from '../application/common/context';
import { Module } from '../domain/permissions';

export const listQ = validate({ query: listQuerySchema });
export const byId = validate({ params: idParam });
export const idOf = (req: Request) => Number(req.params.id);
export const q = (req: Request) => req.query as unknown as ListQuery;

interface CrudHandlers {
  list: (ctx: Ctx, q: ListQuery) => Promise<{ data: unknown; meta: unknown }>;
  get: (ctx: Ctx, id: number) => Promise<unknown>;
  create: (ctx: Ctx, body: never) => Promise<unknown>;
  update: (ctx: Ctx, id: number, body: never) => Promise<unknown>;
  remove: (ctx: Ctx, id: number) => Promise<void>;
}

/**
 * Registers the 5 standard REST routes for a module, each protected by the permission matrix:
 *   GET    /path          list (paginated)
 *   GET    /path/:id      one
 *   POST   /path          create
 *   PATCH  /path/:id      update
 *   DELETE /path/:id      delete
 */
export function crudRoutes(router: Router, path: string, module: Module, h: CrudHandlers, schema: { create: ZodTypeAny; update: ZodTypeAny }) {
  router.get(path, permit(module, 'view'), listQ, asyncHandler(async (req: Request, res: Response) => {
    const { data, meta, ...rest } = await h.list(ctxOf(req), q(req)) as { data: unknown; meta: unknown };
    ok(res, data, { meta, ...rest });
  }));
  router.get(`${path}/:id`, permit(module, 'view'), byId, asyncHandler(async (req, res) => {
    ok(res, await h.get(ctxOf(req), idOf(req)));
  }));
  router.post(path, permit(module, 'create'), validate({ body: schema.create }), asyncHandler(async (req, res) => {
    created(res, await h.create(ctxOf(req), req.body as never));
  }));
  router.patch(`${path}/:id`, permit(module, 'update'), byId, validate({ body: schema.update }), asyncHandler(async (req, res) => {
    ok(res, await h.update(ctxOf(req), idOf(req), req.body as never));
  }));
  router.delete(`${path}/:id`, permit(module, 'delete'), byId, asyncHandler(async (req, res) => {
    await h.remove(ctxOf(req), idOf(req));
    ok(res, null, { message: 'Deleted' });
  }));
}
