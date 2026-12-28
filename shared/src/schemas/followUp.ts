import { z } from "zod";

/** Rated this or more, a game might belong in someone's favourites. */
export const FAVOURITE_OFFER_RATING = 9;

/** The one small offer that can follow saving a log. */
export type FollowUp = "favourite" | "review";

/** What a save just did. The rest is the server's to know. */
export const FollowUpSchema = z
  .object({
    gameId: z.number().int().positive(),
    /** Gave it 9 or 10. */
    loved: z.boolean(),
    finished: z.boolean(),
  })
  .strict();
export type FollowUpInput = z.infer<typeof FollowUpSchema>;

export interface FollowUpAnswer {
  /** Null when there's nothing to offer, or it has been offered before. */
  offer: FollowUp | null;
}
