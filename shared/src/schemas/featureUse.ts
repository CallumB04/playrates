import { z } from "zod";

/** A part of the site being used, for the admin to see what's worth having.
 *  Only that it was: never what was picked or typed. */
export const FeatureUseSchema = z.discriminatedUnion("feature", [
  z
    .object({
      feature: z.literal("wrapped"),
      username: z.string().min(1).max(60),
      year: z.number().int(),
    })
    .strict(),
  z.object({ feature: z.literal("pick") }).strict(),
]);

export type FeatureUse = z.infer<typeof FeatureUseSchema>;
