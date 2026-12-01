import { Router } from 'express';
import { authService } from '../application/services/auth.service';
import { changePasswordSchema, loginSchema, profileSchema, registerSchema } from '../application/dtos/schemas';
import { authenticate, ctxOf } from '../infra/middleware/authenticate';
import { validate } from '../infra/middleware/validate';
import { authLimiter } from '../infra/middleware/rateLimit';
import { asyncHandler, created, ok } from '../infra/utils/http';
import { PERMISSIONS } from '../domain/permissions';

/** Public routes: /ping, /register, /login. Plus /me for the logged-in user. */
export const authRouter = Router();

authRouter.get('/ping', (_req, res) => {
  res.json({ success: true, message: 'pong', service: 'FleetFlow API', time: new Date().toISOString() });
});

authRouter.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(async (req, res) => {
  created(res, await authService.register(req.body));
}));

authRouter.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(async (req, res) => {
  ok(res, await authService.login(req.body, req.ip));
}));

authRouter.get('/me', authenticate, asyncHandler(async (req, res) => {
  ok(res, await authService.me(ctxOf(req)));
}));

authRouter.patch('/me', authenticate, validate({ body: profileSchema }), asyncHandler(async (req, res) => {
  ok(res, await authService.updateProfile(ctxOf(req), req.body));
}));

authRouter.post('/me/password', authenticate, validate({ body: changePasswordSchema }), asyncHandler(async (req, res) => {
  await authService.changePassword(ctxOf(req), req.body);
  ok(res, null, { message: 'Password changed' });
}));

/** The permission matrix, so the frontend can show it on the Users & Roles page. */
authRouter.get('/permissions', authenticate, (_req, res) => {
  ok(res, PERMISSIONS);
});
