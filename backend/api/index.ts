import 'reflect-metadata';
import type { Request, Response } from 'express';
import { createApp } from '../src/app';
import { AppDataSource } from '../src/infra/database/data-source';

/**
 * Vercel entry point (serverless). Vercel calls this function for every request;
 * vercel.json sends all paths here, so the normal Express routes work unchanged.
 * The database connection is opened once and reused while the function stays warm.
 * (Locally we still use src/server.ts with `npm run dev`.)
 */
const app = createApp();
let ready: Promise<unknown> | null = null;

export default async function handler(req: Request, res: Response) {
  if (!AppDataSource.isInitialized) {
    ready ??= AppDataSource.initialize().catch((err) => {
      ready = null; // try again on the next request
      throw err;
    });
    await ready;
  }
  return app(req, res);
}
