import { z } from "zod";
import type { GameLogRollup } from "../logRollup.js";
import type { Review } from "./review.js";
import type { Game } from "./game.js";
import { listQuery } from "./common.js";

export const GAME_STATUSES = [
  "played",
  "playing",
  "backlog",
  "wishlist",
] as const;

export const PLAYED_STATUSES = [
  "finished",
  "mastered",
  "shelved",
  "retired",
] as const;

export const GameStatusSchema = z.enum(GAME_STATUSES);
export const PlayedStatusSchema = z.enum(PLAYED_STATUSES);

export type GameStatus = z.infer<typeof GameStatusSchema>;
export type PlayedStatus = z.infer<typeof PlayedStatusSchema>;

/** 0.5-10 in steps of 0.5, mirroring the CHECK constraint on game_logs.
 *  Zero is not the bottom of the scale, it is the absence of a rating, and
 *  that is what null is for. */
const RatingSchema = z
  .number()
  .min(0.5)
  .max(10)
  .refine((n) => Number.isInteger(n * 2), {
    message: "Rating must be a multiple of 0.5",
  });

/** How much someone wants to play a game on their backlog, in flames. A
 *  backlog log's alone: the service clears it as the log moves on. */
export const HYPE_MAX = 5;

/** What an advanced rating scores, each a whole 1 to 10. All five or none:
 *  an average of three of them isn't the same kind of figure. */
export const RATING_CATEGORIES = [
  "gameplay",
  "story",
  "art",
  "soundtrack",
  "characters",
] as const;
export type RatingCategory = (typeof RATING_CATEGORIES)[number];
export type RatingBreakdown = Record<RatingCategory, number>;

const CategoryScoreSchema = z.number().int().min(1).max(10);
export const RatingBreakdownSchema = z
  .object(
    Object.fromEntries(
      RATING_CATEGORIES.map((c) => [c, CategoryScoreSchema]),
    ) as Record<RatingCategory, typeof CategoryScoreSchema>,
  )
  .strict();

/** The breakdown when every category has a whole score from 1 to 10, else
 *  null: a part-filled one is treated as none. */
export const cleanBreakdown = (
  breakdown: Partial<Record<RatingCategory, unknown>> | null | undefined,
): RatingBreakdown | null => {
  if (!breakdown) return null;
  const kept = {} as RatingBreakdown;
  for (const category of RATING_CATEGORIES) {
    const score = breakdown[category];
    if (typeof score !== "number" || !Number.isInteger(score)) return null;
    if (score < 1 || score > 10) return null;
    kept[category] = score;
  }
  return kept;
};

/** The rating a breakdown makes: its scores' mean, to the nearest half
 *  point. Null for a breakdown that isn't whole. */
export const overallRating = (
  breakdown: Partial<Record<RatingCategory, unknown>> | null | undefined,
): number | null => {
  const whole = cleanBreakdown(breakdown);
  if (!whole) return null;
  const scores = Object.values(whole);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(mean * 2) / 2;
};
export const HypeSchema = z.number().int().min(1).max(HYPE_MAX);

const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date");

const PlatformSlugSchema = z.string().regex(/^[a-z0-9-]+$/);

/** These duplicate the database CHECKs on purpose. Zod gives a 422 with a
 *  field path the form can highlight; the constraint holds regardless of what
 *  writes the row. */
/** The plain object, kept separate so the PATCH schema can `.partial()` it. */
const GameLogFieldsSchema = z
  .object({
    status: GameStatusSchema,
    playedStatus: PlayedStatusSchema.nullish(),
    rating: RatingSchema.nullish(),
    hoursPlayed: z.number().min(0).max(99_999).nullish(),
    hoursToBeat: z.number().min(0).max(99_999).nullish(),
    startDate: IsoDateSchema.nullish(),
    finishDate: IsoDateSchema.nullish(),
    platform: PlatformSlugSchema.nullish(),
    system: PlatformSlugSchema.nullish(),
    achievementsTotal: z.number().int().min(0).nullish(),
    achievementsCompleted: z.number().int().min(0).nullish(),
    hype: HypeSchema.nullish(),
    /** Scores by category. Sent, it sets the rating to their mean; a rating
     *  sent without it clears it, so the two never disagree. */
    ratingBreakdown: RatingBreakdownSchema.nullish(),
  })
  .strict();

/** Applied to the full and partial schemas separately — `.partial()` can't be
 *  called on a schema that already has refinements. */
interface CrossFields {
  achievementsTotal?: number | null;
  achievementsCompleted?: number | null;
  startDate?: string | null;
  finishDate?: string | null;
}

const withCrossFieldChecks = <T extends z.ZodType<CrossFields>>(schema: T) =>
  schema
    .refine(
      (v: CrossFields) =>
        v.achievementsTotal == null ||
        v.achievementsCompleted == null ||
        v.achievementsCompleted <= v.achievementsTotal,
      {
        message: "Completed achievements cannot exceed the total",
        path: ["achievementsCompleted"],
      },
    )
    .refine(
      (v: CrossFields) =>
        !v.startDate || !v.finishDate || v.finishDate >= v.startDate,
      {
        message: "Finish date must be on or after the start date",
        path: ["finishDate"],
      },
    );

export const GameLogInputSchema = withCrossFieldChecks(GameLogFieldsSchema);

export type GameLogInput = z.infer<typeof GameLogFieldsSchema>;

export const GameLogPatchSchema = withCrossFieldChecks(
  GameLogFieldsSchema.partial(),
);

/** A new log names its game in the body: the game alone no longer picks out
 *  one log, so creating is POST /me/logs rather than PUT by game. */
export const GameLogCreateSchema = withCrossFieldChecks(
  GameLogFieldsSchema.extend({ gameId: z.number().int().positive() }),
);

export type GameLogCreate = GameLogInput & { gameId: number };

export type GameLogPatch = z.infer<
  ReturnType<typeof GameLogFieldsSchema.partial>
>;

/**
 * How a shelf is ordered. Two of these sort on the game rather than the log,
 * and every one of them decides what figure the tile prints underneath, so the
 * ordering is legible rather than mysterious.
 */
export const GAME_LOG_SORTS = [
  "rating",
  "gameRating",
  "critic",
  "played",
  "title",
  "released",
  "completion",
  "hoursPlayed",
  "hoursToBeat",
  "added",
  /** How it ended, best first: the played shelf's alone. */
  "ending",
  /** How much you want to play it: the backlog shelf's alone. */
  "hype",
  /** How long IGDB's players took, beside hoursToBeat, the member's own. */
  "gameTimeToBeat",
] as const;

export const GameLogSortSchema = z.enum(GAME_LOG_SORTS).default("rating");
export type GameLogSort = (typeof GAME_LOG_SORTS)[number];

export const SortDirectionSchema = z.enum(["asc", "desc"]).default("desc");
export type SortDirection = z.infer<typeof SortDirectionSchema>;

/** "none" is a filter for played logs carrying no substatus, which is a real
 *  choice and not the absence of one. */
export const PlayedStatusFilterSchema = z.enum([...PLAYED_STATUSES, "none"]);
export type PlayedStatusFilter = z.infer<typeof PlayedStatusFilterSchema>;

export const GameLogQuerySchema = z.object({
  status: GameStatusSchema.optional(),
  playedStatus: PlayedStatusFilterSchema.optional(),
  sort: GameLogSortSchema,
  direction: SortDirectionSchema,
});

/** A shelf's query: a game log query, and a title to narrow it to. */
export const ShelfQuerySchema = GameLogQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  /** Narrows to games with a log on this shelf for any of these
   *  consoles. */
  system: listQuery(z.string().min(1).max(60)),
  /** Genres' slugs, any of them. */
  genre: listQuery(z.string().min(1).max(60)),
  /** Played logs ending any of these ways. */
  playedStatus: listQuery(PlayedStatusFilterSchema),
  /** Only the games the viewer has logged too. For a signed-in viewer of
   *  someone else's shelf. */
  common: z.literal("both").optional(),
});

/** The most a wishlist holds in one answer: it is read whole, to be put in
 *  order, and nobody's is near this. */
export const MAX_WISHLIST = 1000;

export const WishlistQuerySchema = z.object({
  /** Only the games wished for on any of these consoles. */
  system: listQuery(z.string().min(1).max(60)),
  limit: z.coerce.number().int().min(1).max(MAX_WISHLIST).optional(),
});

/** The whole wishlist, in the order wanted: every game in it, once each. */
export const SetWishlistOrderSchema = z
  .object({
    gameIds: z
      .array(z.number().int().positive())
      .max(MAX_WISHLIST)
      .refine((ids) => new Set(ids).size === ids.length, "Each game once"),
  })
  .strict();

export type SetWishlistOrderInput = z.infer<typeof SetWishlistOrderSchema>;

/** `id` is the log's own id; `gameId` is the game it refers to. */
export interface GameLog {
  id: number;
  gameId: number;
  status: GameStatus;
  playedStatus: PlayedStatus | null;
  rating: number | null;
  hoursPlayed: number | null;
  hoursToBeat: number | null;
  startDate: string | null;
  finishDate: string | null;
  platform: string | null;
  /** The machine, where one was named. `platform` is its family. */
  system: string | null;
  achievementsTotal: number | null;
  achievementsCompleted: number | null;
  /** 1 to 5 on a backlog log, otherwise null. Absent from an API before
   *  hype. */
  hype?: number | null;
  /** The scores an advanced rating was made from, when it was. Absent from
   *  an API before them. */
  ratingBreakdown?: RatingBreakdown | null;
  createdAt: string;
  updatedAt: string;
}

/** One console's log, as far as a "have I logged this?" lookup needs. */
export interface LoggedPlatform {
  id: number;
  system: string | null;
  status: GameStatus;
  playedStatus: PlayedStatus | null;
  rating: number | null;
}

/** A game the user has logged, on however many consoles. Unpaginated: a
 *  partial answer makes a tile show the wrong action. The top-level fields
 *  speak for the game: the headline status and the mean rating. */
export interface GameLogSummary {
  gameId: number;
  status: GameStatus;
  playedStatus: PlayedStatus | null;
  rating: number | null;
  logs: LoggedPlatform[];
}

/** A log with its own review, which belongs to it alone. */
export interface LogWithReview extends GameLog {
  review: Review | null;
}

/** What a shelf tile shows of the game itself. */
export type ShelfGame = Pick<
  Game,
  | "id"
  | "title"
  | "slug"
  | "coverUrl"
  | "artworkUrl"
  | "artTone"
  | "releaseDate"
  | "platforms"
  | "avgRating"
  | "criticScore"
  | "timeToBeat"
> &
  /** Whose art suits a 13-year-old. Absent from an API older than them. */
  Partial<Pick<Game, "esrbRating" | "pegiRating">>;

/** A game on a shelf: one tile, however many consoles it was logged on. */
export interface ShelfEntry {
  gameId: number;
  game: ShelfGame | null;
  logs: GameLog[];
  rollup: GameLogRollup;
  /** An adult game, to a viewer who hasn't chosen to see them: it keeps
   *  its place, so the count is right, with nothing of the game shown. */
  hidden?: boolean;
}

/** Everything one person has logged of one game. */
export interface LogBundle {
  gameId: number;
  logs: LogWithReview[];
  rollup: GameLogRollup | null;
}

/** Totals across a user's whole shelf — the log list is paginated, so these
 *  can't be summed client-side. */
export interface UserStats {
  /** Logs, one per console. */
  logCount: number;
  /** Games, however many consoles each was logged on. byStatus counts games
   *  too, as the shelves list each game once. */
  gameCount: number;
  byStatus: Record<string, number>;
  hoursPlayed: number;
  averageRating: number | null;
  ratingCount: number;
}

export const UserStatsQuerySchema = z.object({
  year: z.coerce.number().int().min(1970).max(2200).optional(),
});

/** A game on someone's wishlist: its place, and the consoles it is wished
 *  for, however many. A null console is a wish with none chosen. */
export interface WishlistEntry extends ShelfEntry {
  /** From 1, in the owner's order. */
  rank: number;
  consoles: (string | null)[];
  /** The game's genres' slugs. Absent from an API before genre filters. */
  genres?: string[];
}

export interface WishlistPage {
  data: WishlistEntry[];
  /** Every game on the wishlist, whatever the filter. */
  total: number;
  /** The consoles across the whole wishlist, to filter by. */
  consoles: string[];
  /** The genres across the whole wishlist, as slugs, to filter by. */
  genres?: string[];
}
