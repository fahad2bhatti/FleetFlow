import { NextFunction, Request, Response } from 'express';
import { AppDataSource } from '../database/data-source';
import { Driver, User } from '../../domain/entities';
import { RoleName } from '../../domain/enums';
import { UnauthorizedError } from '../../domain/errors';
import { verifyToken } from '../security/jwt';
import { Ctx } from '../../application/common/context';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by authenticate(): the logged-in user + their company (used for scoping). */
      ctx?: Ctx;
    }
  }
}

/**
 * Checks the "Authorization: Bearer <token>" header.
 * The user is re-read from the database so a disabled user or a changed role takes effect immediately.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedError('Missing access token');

    let payload;
    try {
      payload = verifyToken(token);
    } catch {
      throw new UnauthorizedError('Your session has expired. Please log in again.');
    }

    const user = await AppDataSource.getRepository(User).findOne({ where: { id: payload.sub }, relations: ['role'] });
    if (!user || !user.isActive) throw new UnauthorizedError('Account not found or disabled');

    let driverId: number | null = null;
    if (user.role.name === RoleName.DRIVER) {
      const driver = await AppDataSource.getRepository(Driver).findOne({ where: { userId: user.id } });
      driverId = driver?.id ?? null;
    }

    req.ctx = { userId: user.id, companyId: user.companyId, role: user.role.name, name: user.name, ip: req.ip, driverId };
    next();
  } catch (err) {
    next(err);
  }
}

/** Shortcut used by route handlers after authenticate(). */
export function ctxOf(req: Request): Ctx {
  if (!req.ctx) throw new UnauthorizedError();
  return req.ctx;
}
