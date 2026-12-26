import { z } from "zod";

/**
 * PlayRates Wrapped: a member's year in games, as story slides and a
 * picture to post. Each year's opens on 10 December and stays on home and
 * profiles until 15 January; its page and picture stay at their address
 * after that, so a post made in the window keeps working.
 */
export const WRAPPED_FIRST_YEAR = 2026;
/** The day of December a year's Wrapped opens. */
export const WRAPPED_OPENS_DAY = 10;
/** The last day of January it's still offered on home and profiles. */
export const WRAPPED_CLOSES_DAY = 15;
/** Fewer games than this in a year makes too thin a story to tell. */
export const WRAPPED_MIN_GAMES = 3;
/** "More hours than 82% of members" is only said from here up: lower, it
 *  reads as a telling-off. */
export const WRAPPED_COMPARE_FROM = 50;

/** The year whose Wrapped is offered on this date, in UTC; null outside the
 *  window. */
export const wrappedYearAt = (now: Date): number | null => {
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  const year = now.getUTCFullYear();
  const at =
    month === 11 && day >= WRAPPED_OPENS_DAY
      ? year
      : month === 0 && day <= WRAPPED_CLOSES_DAY
        ? year - 1
        : null;
  return at !== null && at >= WRAPPED_FIRST_YEAR ? at : null;
};

/** The day of December the admins are first reminded to publish a year's
 *  Wrapped, ahead of it opening. */
export const WRAPPED_PROMPT_DAY = 1;

/** The year whose Wrapped the admins are seeing to on this date: from the
 *  reminder on 1 December to the window closing in January; null between. */
export const wrappedSeasonAt = (now: Date): number | null => {
  const month = now.getUTCMonth();
  const year = now.getUTCFullYear();
  const at =
    month === 11 && now.getUTCDate() >= WRAPPED_PROMPT_DAY
      ? year
      : month === 0 && now.getUTCDate() <= WRAPPED_CLOSES_DAY
        ? year - 1
        : null;
  return at !== null && at >= WRAPPED_FIRST_YEAR ? at : null;
};

/** Whether others may see a year's Wrapped: its owner's switch. */
export const WrappedSharingSchema = z.object({ shared: z.boolean() });
export type WrappedSharing = z.infer<typeof WrappedSharingSchema>;

/** A year's Wrapped as the admin panel shows it. The announcement (each
 *  member's bell, then the news email) waits for an admin to publish it, and so does everyone seeing it. */
export interface AdminWrapped {
  year: number;
  /** The day it opens to members, YYYY-MM-DD. */
  opensOn: string;
  /** In its window today, so it can be published. */
  open: boolean;
  /** When an admin published it; null while it waits. */
  publishedAt: string | null;
  /** Whether the news email has gone; it's tried again each evening. */
  emailed: boolean;
}

/** Who publishing a year's Wrapped tells, by username. Who it would reach
 *  now while it waits; who it reached once it's out. */
export interface AdminWrappedAudience {
  /** Everyone with an account, to read the rest against. */
  members: number;
  /** Told in the app. */
  notified: string[];
  /** Sent the news email. */
  emailed: string[];
  /** Has opened their own. Absent from an API older than it. */
  opened?: string[];
}

/** A year's Wrapped waiting on an admin, for the overview. */
export interface AdminWrappedWaiting {
  year: number;
  open: boolean;
}

/** A year whose Wrapped exists: opened already, and not before the first. */
export const isWrappedYear = (year: number, now: Date): boolean => {
  if (!Number.isInteger(year) || year < WRAPPED_FIRST_YEAR) return false;
  const opens = Date.UTC(year, 11, WRAPPED_OPENS_DAY);
  return now.getTime() >= opens;
};

export const WrappedParamsSchema = z.object({
  username: z.string().min(1).max(40),
  year: z.coerce.number().int().min(WRAPPED_FIRST_YEAR).max(2200),
});

export const WRAPPED_LAYOUTS = ["story", "wide"] as const;
export type WrappedLayout = (typeof WRAPPED_LAYOUTS)[number];

export const WrappedImageQuerySchema = z.object({
  layout: z.enum(WRAPPED_LAYOUTS).default("story"),
  v: z.string().max(64).optional(),
});

/** A game as Wrapped shows it. */
export interface WrappedGame {
  id: number;
  title: string;
  coverUrl: string | null;
}

export interface WrappedRated extends WrappedGame {
  /** Its wide art: the top one's is behind the shared picture. */
  artUrl?: string | null;
  /** Its mean rating across the year's logs, out of 10. */
  rating: number;
}

/** A first or last game finished, with when: the first's start, the
 *  last's finish. Either can be missing from a log, or from an API that
 *  predates them. */
export interface WrappedFinished extends WrappedGame {
  /** YYYY-MM-DD. */
  startedOn?: string | null;
  /** YYYY-MM-DD. */
  finishedOn?: string | null;
}

/** A game of the year, with what a slide needs to choose its own: the
 *  genre's, the console's, the month's. */
export interface WrappedPlayed extends WrappedGame {
  hours: number | null;
  /** Its mean rating across the year's logs, out of 10. */
  rating: number | null;
  finished: boolean;
  /** The months it was played in, 1 to 12. */
  months: number[];
  /** Platform system slugs, as topPlatform.slug has them. */
  systems: string[];
  /** Genre slugs, as topGenre.slug has them. */
  genres: string[];
}

export interface Wrapped {
  /** Whether others may see it. Only its owner is told, and an API older
   *  than the switch says nothing. */
  shared?: boolean;
  username: string;
  year: number;
  /** Enough games in the year for a story; below it, the rest is empty. */
  eligible: boolean;
  /** Games with a log in the year, by when they were played. */
  gamesLogged: number;
  /** Of those, finished or mastered. */
  gamesFinished: number;
  hoursPlayed: number;
  /** Games per month, January first: twelve numbers. */
  months: number[];
  /** 1 to 12; null with nothing dated. */
  busiestMonth: number | null;
  topRated: WrappedRated[];
  topPlatform: { slug: string; name: string; games: number } | null;
  topGenre: { slug: string; name: string; games: number } | null;
  /** The game with the most hours in the year. */
  longest: (WrappedGame & { hours: number }) | null;
  /** The first and last games finished in the year, by finish date. */
  firstFinished: WrappedFinished | null;
  lastFinished: WrappedFinished | null;
  /** The first and last games started in the year, by start date: what
   *  the story shows, as a game begun the year before isn't the year's.
   *  Absent from an API older than it. */
  firstStarted?: WrappedFinished | null;
  lastStarted?: WrappedFinished | null;
  /** The share of members with hours in the year who played fewer, 0 to
   *  100; null below WRAPPED_COMPARE_FROM, or with no hours. */
  hoursBeat: number | null;
  /** Every game of the year, most hours first; empty when not eligible. */
  played: WrappedPlayed[];
}

/** The picture's version: it changes when what it shows does, so a cached
 *  copy is never stale and an unchanged one is never fetched again. */
export const WRAPPED_IMAGE_REVISION = 5;

export const wrappedVersion = (w: Wrapped): string => {
  const shown = JSON.stringify([
    w.gamesLogged,
    w.gamesFinished,
    w.hoursPlayed,
    w.busiestMonth,
    w.topRated.map((g) => [g.id, g.rating]),
    w.topPlatform?.slug,
    w.topGenre?.slug,
    w.longest?.id,
    w.hoursBeat,
  ]);
  let hash = 5381;
  for (let i = 0; i < shown.length; i += 1) {
    hash = ((hash << 5) + hash + shown.charCodeAt(i)) | 0;
  }
  return `${WRAPPED_IMAGE_REVISION}.${(hash >>> 0).toString(36)}`;
};

export const wrappedPath = (username: string, year: number): string =>
  `/user/${username}/wrapped/${year}`;

/** Whole hours once there are enough that the tenth is noise. */
export const formatWrappedHours = (hours: number): string =>
  (hours >= 10 ? Math.round(hours) : hours).toLocaleString("en-GB", {
    maximumFractionDigits: 1,
  });

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** 1 to 12, as busiestMonth has it. */
export const wrappedMonthName = (month: number): string =>
  MONTHS[month - 1] ?? "";

export interface WrappedStat {
  key:
    "played" | "finished" | "hours" | "busiest" | "platform" | "genre" | "beat";
  value: string;
  label: string;
}

/** The figures a picture shows, in its order. Anything missing is left
 *  out rather than drawn as a nought. */
export const wrappedStats = (w: Wrapped): WrappedStat[] => {
  const stats: (WrappedStat | null)[] = [
    {
      key: "played",
      value: w.gamesLogged.toLocaleString("en-GB"),
      label: w.gamesLogged === 1 ? "game played" : "games played",
    },
    w.gamesFinished > 0
      ? {
          key: "finished",
          value: w.gamesFinished.toLocaleString("en-GB"),
          label: w.gamesFinished === 1 ? "game finished" : "games finished",
        }
      : null,
    w.hoursPlayed > 0
      ? {
          key: "hours",
          value: formatWrappedHours(w.hoursPlayed),
          label: w.hoursPlayed === 1 ? "hour played" : "hours played",
        }
      : null,
    w.busiestMonth !== null
      ? {
          key: "busiest",
          value: wrappedMonthName(w.busiestMonth),
          label: "busiest month",
        }
      : null,
    w.topPlatform
      ? { key: "platform", value: w.topPlatform.name, label: "most played on" }
      : null,
    w.topGenre
      ? { key: "genre", value: w.topGenre.name, label: "top genre" }
      : null,
    w.hoursBeat !== null && w.hoursBeat > 0
      ? {
          key: "beat",
          value: `${w.hoursBeat}%`,
          label: "of members played fewer hours",
        }
      : null,
  ];
  return stats.filter((s): s is WrappedStat => s !== null);
};
