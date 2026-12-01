import { NextFunction, Request, Response } from 'express';
import { RoleName } from '../../domain/enums';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors';
import { Action, Module, PERMISSIONS } from '../../domain/permissions';

/** authorize('super_admin', 'fleet_manager') -> only these roles may continue. */
export function authorize(...roles: RoleName[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.ctx) return next(new UnauthorizedError());
    if (!roles.includes(req.ctx.role)) return next(new ForbiddenError());
    next();
  };
}

/** permit('vehicles', 'create') -> reads the allowed roles from the permission matrix. */
export function permit(module: Module, action: Action) {
  return authorize(...(PERMISSIONS[module][action] ?? []));
}
