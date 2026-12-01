import { NextFunction, Request, Response } from 'express';
import { ZodTypeAny } from 'zod';
import { ValidationError } from '../../domain/errors';

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/** Validates and cleans body / query / params with zod. Invalid input -> 422 with field errors. */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const errors: Record<string, string[]> = {};
    for (const part of ['params', 'query', 'body'] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part] ?? {});
      if (!result.success) {
        for (const issue of result.error.issues) {
          const key = issue.path.join('.') || part;
          (errors[key] ??= []).push(issue.message);
        }
      } else {
        // Express 4 lets us replace these with the cleaned values
        (req as unknown as Record<string, unknown>)[part] = result.data;
      }
    }
    if (Object.keys(errors).length) return next(new ValidationError(errors));
    next();
  };
}
