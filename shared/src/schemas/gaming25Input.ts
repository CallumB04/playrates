import { z } from "zod";
import {
  type Gaming25Category,
  GAMING_25_CATEGORIES, GAMING_25_IMAGE_LAYOUTS } from "./gaming25.js";

/* What the API checks input against. Apart from gaming25.ts, which the app's
   first page needs, so zod loads only with the pages that use it. */

export const Gaming25CategorySchema = z.enum(
  GAMING_25_CATEGORIES.map((c) => c.key) as [
    Gaming25Category,
    ...Gaming25Category[],
  ],
);

export const Gaming25PickParamSchema = z.object({
  category: Gaming25CategorySchema,
});

export const SetGaming25PickSchema = z
  .object({ gameId: z.number().int().positive() })
  .strict();

export const Gaming25ImageQuerySchema = z.object({
  layout: z.enum(GAMING_25_IMAGE_LAYOUTS).default("portrait"),
  /** Only there to change the URL when the grid changes. */
  v: z.string().max(64).optional(),
});

export const MostLovedGaming25sQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(24).default(5),
});
