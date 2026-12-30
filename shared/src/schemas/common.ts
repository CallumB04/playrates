import { z } from "zod";

/** Query params arrive as strings, so numeric fields coerce. The cap on
 *  `limit` stops one request pulling a whole table, and the one on `page`
 *  one asking the database to skip past millions of rows. */
export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

/** Not z.coerce.boolean() — that's Boolean(value), so "?flag=false" would
 *  parse as true. */
export const BooleanQuerySchema = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .transform((v) => v === true || v === "true" || v === "1");

/** The most values one filter takes at once. */
export const MAX_FILTER_VALUES = 12;

/**
 * A filter that takes one value or several, comma-separated in one
 * parameter ("ds,3ds"), matching any of them. One value alone is what
 * older tabs send, so it reads as before. Empty is no filter.
 */
export const listQuery = <T extends z.ZodTypeAny>(item: T) =>
  z.preprocess((value) => {
    if (value === undefined || value === null) return undefined;
    const parts = (Array.isArray(value) ? value : [value])
      .flatMap((v) => String(v).split(","))
      .map((v) => v.trim())
      .filter(Boolean);
    return parts.length > 0 ? [...new Set(parts)] : undefined;
  }, z.array(item).min(1).max(MAX_FILTER_VALUES).optional());

export type Pagination = z.infer<typeof PaginationSchema>;

export const GameIdParamSchema = z.object({
  gameId: z.coerce.number().int().positive(),
});

/** A log's own id. With a log per console, the game alone no longer picks
 *  one out. */
export const LogIdParamSchema = z.object({
  logId: z.coerce.number().int().positive(),
});

export const GameIdQuerySchema = z.object({
  gameId: z.coerce.number().int().positive(),
});

export const UsernameParamSchema = z.object({
  username: z.string().min(1).max(40),
});

export const UserIdSchema = z.object({
  userId: z.guid(),
});

/** Shape every list endpoint returns. */
export interface Paginated<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    /** Nothing matched the search outright; these are the nearest titles. */
    approximate?: boolean;
    /** A quick search found few enough that IGDB may know of more. */
    thin?: boolean;
  };
}

/** Shape every error response takes. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}
