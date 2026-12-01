import { z } from 'zod';

/** Query string accepted by every list endpoint: ?page=1&limit=10&search=fsd&sortBy=createdAt&sortOrder=desc&status=available */
export const listQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(500).default(10),
    search: z.string().trim().max(100).optional(),
    sortBy: z.string().max(50).optional(),
    sortOrder: z.enum(['asc', 'desc', 'ASC', 'DESC']).optional(),
    from: z.string().optional(),
    to: z.string().optional(),
  })
  .passthrough(); // extra keys are used as filters (only whitelisted ones are applied)

export type ListQuery = z.infer<typeof listQuerySchema> & Record<string, unknown>;

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export function pageMeta(page: number, limit: number, total: number): PageMeta {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}
