import { NextFunction, Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { AppError } from '../../domain/errors';
import { env } from '../config/env';

/** Turns every error into the same JSON shape: { success: false, error: { code, message, details } } */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
  }

  // PostgreSQL errors (unique / foreign key / bad value)
  if (err instanceof QueryFailedError) {
    const pg = err as QueryFailedError & { code?: string; detail?: string };
    if (pg.code === '23505') {
      return res.status(409).json({ success: false, error: { code: 'DUPLICATE', message: 'A record with these details already exists', details: pg.detail } });
    }
    if (pg.code === '23503') {
      return res.status(409).json({ success: false, error: { code: 'IN_USE', message: 'This record is linked to other records and cannot be changed or deleted', details: pg.detail } });
    }
    if (pg.code === '22P02' || pg.code === '22007') {
      return res.status(400).json({ success: false, error: { code: 'BAD_VALUE', message: 'One of the values has the wrong format' } });
    }
  }

  // Malformed JSON body
  if (err instanceof SyntaxError && 'body' in (err as object)) {
    return res.status(400).json({ success: false, error: { code: 'BAD_JSON', message: 'Request body is not valid JSON' } });
  }

  console.error('[error]', err);
  const message = env.nodeEnv === 'production' ? 'Something went wrong' : (err as Error)?.message ?? 'Something went wrong';
  return res.status(500).json({ success: false, error: { code: 'SERVER_ERROR', message } });
}

export function notFound(req: Request, res: Response) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl} not found` } });
}
