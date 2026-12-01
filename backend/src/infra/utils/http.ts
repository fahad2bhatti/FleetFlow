import { NextFunction, Request, RequestHandler, Response } from 'express';

/** Lets async route handlers throw; the error goes to the global error handler. */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

/** Standard success response: { success: true, data, meta?, message? } */
export function ok(res: Response, data: unknown, extra: Record<string, unknown> = {}, status = 200) {
  return res.status(status).json({ success: true, data, ...extra });
}

export const created = (res: Response, data: unknown) => ok(res, data, { message: 'Created' }, 201);

/** Turns rows into a CSV string (used by report exports). */
export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}

export function sendCsv(res: Response, filename: string, rows: Record<string, unknown>[]) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('﻿' + toCsv(rows)); // BOM so Excel opens it with the right encoding
}
