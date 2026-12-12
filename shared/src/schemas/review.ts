import { z } from "zod";
import type { ReactionCount, ReactionKey } from "./reactions.js";
import type { ProfileAccent } from "./profileAccent.js";
import { PaginationSchema } from "./common.js";
import {
  RichTextDocSchema,
  countImages,
  toExcerpt,
  toPlainText,
  type RichTextDoc,
} from "./richText.js";

export const REVIEW_MAX_CHARS = 5000;

/** A review's words with their formatting: a community message without
 *  pictures, at a review's length. */
export const ReviewRichBodySchema = RichTextDocSchema.superRefine(
  (doc, ctx) => {
    if (countImages(doc) > 0) {
      ctx.addIssue({
        code: "custom",
        message: "A review cannot hold pictures",
      });
    }
    if (toPlainText(doc).length > REVIEW_MAX_CHARS) {
      ctx.addIssue({
        code: "custom",
        message: `A review must be at most ${REVIEW_MAX_CHARS} characters`,
      });
    }
  },
);

/** The plain body that goes beside a formatted one. Everything that shows a
 *  review away from its own page (cards, emails, link previews, an older
 *  tab) reads this, so a marked spoiler never shows there. Cut to fit,
 *  since a run of short spoilers grows into longer placeholders. */
export const reviewBodyOf = (doc: RichTextDoc): string =>
  toExcerpt(doc, REVIEW_MAX_CHARS, { hideSpoilers: true });

export const ReviewInputSchema = z
  .object({
    body: z
      .string()
      .trim()
      .min(1, "A review cannot be empty")
      .max(
        REVIEW_MAX_CHARS,
        `A review must be at most ${REVIEW_MAX_CHARS} characters`,
      ),
    /** The same review with its formatting. Given, it decides the body:
     *  the server writes `body` from it. */
    richBody: ReviewRichBodySchema.optional(),
    isPublic: z.boolean().default(true),
    /** Hides the body until a reader asks to see it. */
    containsSpoilers: z.boolean().default(false),
  })
  .strict();

export type ReviewInput = z.infer<typeof ReviewInputSchema>;

export interface Review {
  id: number;
  gameId: number;
  /** The log it reviews: one console's run of the game. */
  logId: number;
  /** Plain text, with any marked spoilers as "[spoiler]". */
  body: string;
  /** The review as written, formatting and spoiler marks included. Null for
   *  one written as plain text, and absent from an API older than it. */
  richBody?: RichTextDoc | null;
  isPublic: boolean;
  containsSpoilers: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewAuthor {
  id: string;
  username: string;
  avatarUrl: string | null;
  /** Colours the generated avatar where there is no picture. */
  accent: ProfileAccent;
  online: boolean;
}

/** The game a review is about, so a review can be rendered away from it. */
export interface ReviewGame {
  id: number;
  title: string;
  coverUrl: string | null;
  /** Wide art for a card's backdrop, the cover where it has none. Absent
   *  from an API older than it. */
  artworkUrl?: string | null;
}

/** A review with its author, and the rating from that author's log. */
export interface ReviewWithAuthor extends Review {
  /** Null for a private account the viewer cannot see: no name, no picture,
   *  and none of the log details below. */
  author: ReviewAuthor | null;
  /** Joined from the author's log of this game, if they have one. */
  rating: number | null;
  /** Hours on the clock when the review was written — a 9.0 after eighty hours
   *  is a different claim from a 9.0 after two. */
  hoursPlayed: number | null;
  /** The state the review was written in, from the author's log. */
  status: string | null;
  playedStatus: string | null;
  platform: string | null;
  /** The console the review is about. */
  system: string | null;
  game: ReviewGame;
  voteCount: number;
  /** Whether the viewer has reacted to it. False when signed out. */
  votedByViewer: boolean;
  myReaction: ReactionKey | null;
  reactions: ReactionCount[];
}

/**
 * Rating sorts read the review_cards view: the rating isn't on the reviews
 * table, so ordering by it needs the join in SQL. Unrated sorts last.
 */
export const REVIEW_SORTS = [
  "recent",
  "oldest",
  "helpful",
  "rating-high",
  "rating-low",
] as const;
export const ReviewSortSchema = z.enum(REVIEW_SORTS).default("recent");
export type ReviewSort = z.infer<typeof ReviewSortSchema>;

export const ReviewQuerySchema = PaginationSchema.extend({
  sort: ReviewSortSchema,
});
