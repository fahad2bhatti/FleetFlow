import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

/** Max 20 login/register attempts per IP per 15 minutes (stops password guessing). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts. Try again in 15 minutes.' } },
});
