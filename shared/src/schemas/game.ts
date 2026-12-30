import { z } from "zod";
import { BooleanQuerySchema, listQuery, PaginationSchema } from "./common.js";

/** How much of a release date is known. IGDB parks "2027" on 31 Dec and
 *  "Q1 2027" on 31 Mar, which read as real days without this. */
export const RELEASE_PRECISIONS = ["day", "month", "quarter", "year"] as const;
export type ReleasePrecision = (typeof RELEASE_PRECISIONS)[number];

export type ArtTone = "dark" | "light";

export interface Game {
  id: number;
  /** Null only on a game from before IGDB, not yet replaced. */
  igdbId: number | null;
  slug: string;
  title: string;
  description: string;
  coverUrl: string | null;
  /** Wide art to sit behind things: a screenshot first, then artwork, else
   *  the cover again. */
  artworkUrl: string | null;
  /** Whether words stand on that art in white or in ink. Absent until it
   *  has been worked out, which reads as dark. */
  artTone?: ArtTone;
  releaseDate: string | null;
  /** How much of releaseDate is known. Absent or null reads as a day, as
   *  everything did before it was kept. */
  releasePrecision?: ReleasePrecision | null;
  /** Platform family slugs, e.g. ["steam", "xbox"]. */
  platforms: string[];
  /** The individual machines, e.g. ["playstation5", "xbox-series-x"]. */
  systems: string[];
  hasSexualContent: boolean;
  isTrending: boolean;
  genres: string[];
  /** Studios credited with making it, in IGDB's order. */
  developers: string[];
  publishers: string[];
  /** The game's own site, not a store page. */
  website: string | null;
  /** Display-ready: "Mature", "Everyone 10+". */
  esrbRating: string | null;
  /** PEGI's age, "3" to "18". Absent from an API older than it. */
  pegiRating?: string | null;
  /** Professional reviews, averaged, 0-100. */
  criticScore: number | null;
  /** Other covers to page through after the main one: special editions,
   *  regional releases. Empty for most games. */
  altCovers: { url: string; label: string }[];
  /** PlayRates logs for this game. */
  logCount: number;
  /** Mean PlayRates rating, and how many it is made of. */
  avgRating: number | null;
  ratingCount: number;
  /** IGDB players' times, when it has any. Absent from an older API. */
  timeToBeat?: GameTimeToBeat | null;
  /** On one game's own answer: IGDB hasn't been asked for its times lately,
   *  so the page should ask at `/games/:id/time-to-beat`. */
  timeToBeatPending?: true;
}

export interface GameTimeToBeatAnswer {
  timeToBeat: GameTimeToBeat | null;
}

/** How long IGDB's players took, in hours: rushed through the story, with
 *  some extras, and to 100%. Each can be missing; `count` is how many
 *  answered. */
export interface GameTimeToBeat {
  hastily: number | null;
  normally: number | null;
  completely: number | null;
  count: number;
}

/** One of a game's wide pictures, offered as a profile's background. */
export interface GameBackdrop {
  url: string;
  /** The same picture small, for choosing between them. */
  thumbUrl: string;
}

/** Where a game page points onwards. Each part is empty or null when there
 *  is nothing for it in the catalogue. */
export interface GameRelated {
  series: { name: string; games: Game[] } | null;
  developer: { name: string; games: Game[] } | null;
  similar: Game[];
}

export interface GameStats {
  logCount: number;
  byStatus: Record<string, number>;
  /** How the played logs ended. A subset of byStatus.played, so these are not
   *  summed into the total — the remainder recorded no ending. */
  byPlayedStatus: Record<string, number>;
  averageRating: number | null;
  ratingCount: number;
  /** Twenty buckets of 0.5, so the rating plate shows a shape, not just a mean. */
  ratingBuckets: number[];
  /** This site's own figures. Null where nobody has recorded one yet — zero
   *  would read as a finding. */
  avgHoursPlayed: number | null;
  avgHoursToBeat: number | null;
  /** Mean achievement completion across logs that recorded any, 0 to 1. */
  avgCompletion: number | null;
}

const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date");

/**
 * How the library is ordered. PlayRates figures, and the critics' — IGDB's
 * rating count is the hidden tiebreaker under "logged", not a sort of its
 * own.
 */
export const GAME_SORTS = [
  "logged",
  "title",
  "released",
  "rating",
  "critic",
  // Not yet out, soonest first. Not a library sort: the upcoming page's.
  "upcoming",
  // The critics' score, weighed by how many players know the game. Not a
  // library sort: a year's best.
  "acclaimed",
  // IGDB players' time to beat; only games with one.
  "shortest",
  "longest",
  // Best match to the search first, as search_games ranks it; without a
  // search, the default. Not a library sort: a picker's.
  "relevance",
] as const;
export const GameSortSchema = z.enum(GAME_SORTS).default("logged");
export type GameSort = z.infer<typeof GameSortSchema>;

/** The library's last page is past 1000 for the whole catalogue, at a phone's
 *  twelve a page about 8000. Each sort's index carries its filters, so even
 *  past the end a page costs one walk of an index the size of the catalogue. */
export const GAME_PAGE_MAX = 20_000;

/** Library filters. They run in SQL, so the page never holds the whole
 *  catalogue in memory. */
export const GameQuerySchema = PaginationSchema.extend({
  page: z.coerce.number().int().min(1).max(GAME_PAGE_MAX).default(1),
  search: z.string().trim().max(200).optional(),
  platform: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  /** Machines within a family, any of them: a PS5 rather than
   *  "PlayStation", or a DS and a 3DS. */
  system: listQuery(
    z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(40),
  ),
  /** Genres, any of them. */
  genre: listQuery(
    z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(60),
  ),
  trending: BooleanQuerySchema.optional(),
  /** Requires auth: excludes games the caller has already logged. */
  excludeLogged: BooleanQuerySchema.default(false),
  sort: GameSortSchema,
  /** Release-date window, so "new releases" can exclude unreleased titles. */
  releasedAfter: IsoDateSchema.optional(),
  releasedBefore: IsoDateSchema.optional(),
  /** Leaves out games rated for adults (ESRB Mature or Adults Only, PEGI
   *  18), for what a newcomer is shown before they've searched. */
  forTeens: BooleanQuerySchema.optional(),
  /** Whether the reply needs the total. A rail shows no page count, and
   *  counting is most of what a listing costs. */
  count: BooleanQuerySchema.default(true),
});

/** The library's shelves for browsing, in the order they show. */
export const GAME_SHELVES = ["weekend", "worlds", "classics"] as const;
export type GameShelfKey = (typeof GAME_SHELVES)[number];

/** A few well-known games that go together. The same for everyone, so with
 *  nothing rated for adults; one that can't fill isn't sent. */
export interface GameShelf {
  key: GameShelfKey;
  games: Game[];
}

export type GameQuery = z.infer<typeof GameQuerySchema>;

export const GameSearchSchema = PaginationSchema.extend({
  q: z.string().trim().min(1).max(200),
  /** Allow falling through to the upstream provider on a cache miss. */
  remote: BooleanQuerySchema.default(true),
});

export const GameImportSchema = z
  .object({
    igdbId: z.number().int().positive(),
  })
  .strict();

export const PlatformSchema = z.object({
  slug: z.string(),
  displayName: z.string(),
  sortOrder: z.number(),
});

export type Platform = z.infer<typeof PlatformSchema>;

/** One machine within a family: a PS5 rather than "PlayStation". What the log
 *  editor offers, and what a log records alongside its family. */
export const PlatformSystemSchema = z.object({
  slug: z.string(),
  displayName: z.string(),
  /** The family it belongs to, and the mark it inherits. */
  platformSlug: z.string(),
  sortOrder: z.number(),
});

export type PlatformSystem = z.infer<typeof PlatformSystemSchema>;

/** Game Pass is a subscription, not a machine, so no catalogue lists it on a
 *  game. It can be played through on any game that is on PC or Xbox. */
const GAME_PASS = "pc-game-pass";
/** Whether a platform has games to browse. Game Pass never does, so it's left
 *  out of the library's filter and has no page of its own. */
export const isBrowsable = (platformSlug: string): boolean =>
  platformSlug !== GAME_PASS;

const GAME_PASS_HOSTS = ["steam", "other-pc", "xbox-series-x", "xbox-one"];

const OTHER_PC = "other-pc";
const OTHER_CONSOLE = "other-console";
const PCS = ["steam", "pc-game-pass", OTHER_PC];
/** Every machine that isn't a console: the PC storefronts, phones, Macs and
 *  the home computers. */
const NOT_CONSOLES = new Set([
  ...PCS,
  "ios",
  "android",
  "macos",
  "macintosh",
  "apple-ii",
  "linux",
  "web",
  "atari-st",
  "atari-8-bit",
  "commodore-amiga",
]);

/** The consoles a log of this game can name: the ones the catalogue lists,
 *  Game Pass wherever it could be how someone played it, and Other PC and
 *  Other console for a copy on a machine the list doesn't name. */
export const loggableSystems = (gameSystems: readonly string[]): string[] => {
  const out = [...gameSystems];
  const add = (slug: string) => {
    if (!out.includes(slug)) out.push(slug);
  };
  if (gameSystems.some((s) => GAME_PASS_HOSTS.includes(s))) add(GAME_PASS);
  if (gameSystems.some((s) => PCS.includes(s))) add(OTHER_PC);
  if (gameSystems.some((s) => !NOT_CONSOLES.has(s))) add(OTHER_CONSOLE);
  return out;
};

export const GenreSchema = z.object({
  slug: z.string(),
  name: z.string(),
});

export type Genre = z.infer<typeof GenreSchema>;
