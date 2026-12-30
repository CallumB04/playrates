import { z } from "zod";

/** Rated this or more, a game might belong in someone's favourites. */
export const FAVOURITE_OFFER_RATING = 9;

/** The one small offer that can follow saving a log: a place in their
 *  favourites, a review to write, a friend's review of it, or what to play
 *  next. */
export type FollowUp = "favourite" | "review" | "friend" | "next";

/** What a save just did. The rest is the server's to know. */
export const FollowUpSchema = z
  .object({
    gameId: z.number().int().positive(),
    /** Gave it 9 or 10. */
    loved: z.boolean(),
    /** Marked it finished, mastered, shelved or retired. */
    done: z.boolean(),
  })
  .strict();
export type FollowUpInput = z.infer<typeof FollowUpSchema>;

export interface FollowUpAnswer {
  /** Null when there's nothing to offer, or it has been offered before. */
  offer: FollowUp | null;
  /** Whose review it is, for one about a friend's. */
  friend?: { username: string; reviewId: number };
}
