import {
  WRAPPED_COMPARE_FROM,
  WRAPPED_MIN_GAMES,
  formatWrappedHours,
  type Wrapped,
  type WrappedFinished,
  type WrappedGame,
  type WrappedPlayed,
} from "@playrates/shared";

/** A game as public.user_wrapped returns it. */
export interface WrappedGameRow {
  id: number;
  title: string;
  cover_url: string | null;
  box_art_url: string | null;
}

export type WrappedFinishedRow = WrappedGameRow & {
  started_on?: string | null;
  finished_on?: string | null;
};

/** public.user_wrapped's answer, as it comes back over PostgREST. */
export interface WrappedRow {
  gamesLogged: number;
  gamesFinished: number;
  hoursPlayed: number | string | null;
  months: number[] | null;
  busiestMonth: number | null;
  topRated: (WrappedGameRow & { rating: number | string })[];
  topPlatform: { slug: string; name: string; games: number } | null;
  topGenre: { slug: string; name: string; games: number } | null;
  longest: (WrappedGameRow & { hours: number | string }) | null;
  firstFinished: WrappedFinishedRow | null;
  lastFinished: WrappedFinishedRow | null;
  firstStarted?: WrappedFinishedRow | null;
  lastStarted?: WrappedFinishedRow | null;
  hoursBeat: number | null;
  hoursCompared: number;
  played: (WrappedGameRow & {
    hours: number | string | null;
    rating: number | string | null;
    finished: boolean;
    months: number[];
    systems: string[];
    genres: string[];
  })[];
}

/** A year's figures before the service decides what's said of them. */
export type WrappedFigures = Omit<Wrapped, "username" | "year" | "eligible"> & {
  /** How many members hoursBeat is out of. */
  hoursCompared: number;
};

// As toGame has it: tiles want the portrait box art.
const toWrappedGame = (row: WrappedGameRow): WrappedGame => ({
  id: Number(row.id),
  title: row.title,
  coverUrl: row.box_art_url ?? row.cover_url,
});

const toWrappedFinished = (row: WrappedFinishedRow): WrappedFinished => ({
  ...toWrappedGame(row),
  startedOn: row.started_on ?? null,
  finishedOn: row.finished_on ?? null,
});

const orNull = <T, U>(row: T | null | undefined, map: (row: T) => U) =>
  row ? map(row) : null;

export const toWrappedFigures = (row: WrappedRow): WrappedFigures => ({
  gamesLogged: row.gamesLogged,
  gamesFinished: row.gamesFinished,
  hoursPlayed: Math.round(Number(row.hoursPlayed ?? 0) * 10) / 10,
  months: row.months ?? Array.from({ length: 12 }, () => 0),
  busiestMonth: row.busiestMonth,
  topRated: row.topRated.map((g) => ({
    ...toWrappedGame(g),
    artUrl: g.cover_url,
    rating: Number(g.rating),
  })),
  topPlatform: row.topPlatform,
  topGenre: row.topGenre,
  longest: orNull(row.longest, (g) => ({
    ...toWrappedGame(g),
    hours: Number(g.hours),
  })),
  firstFinished: orNull(row.firstFinished, toWrappedFinished),
  lastFinished: orNull(row.lastFinished, toWrappedFinished),
  firstStarted: orNull(row.firstStarted ?? null, toWrappedFinished),
  lastStarted: orNull(row.lastStarted ?? null, toWrappedFinished),
  hoursBeat: row.hoursBeat,
  hoursCompared: row.hoursCompared,
  played: (row.played ?? []).map((g): WrappedPlayed => ({
    ...toWrappedGame(g),
    hours: g.hours === null ? null : Number(g.hours),
    rating: g.rating === null ? null : Number(g.rating),
    finished: g.finished,
    months: g.months,
    systems: g.systems,
    genres: g.genres,
  })),
});

/**
 * What a year's Wrapped says. Too few games and it's only the counts;
 * too few members to compare with and it says nothing of the comparison.
 */
export const toWrapped = (
  username: string,
  year: number,
  figures: WrappedFigures,
): Wrapped => {
  const { hoursCompared, ...rest } = figures;
  const eligible = figures.gamesLogged >= WRAPPED_MIN_GAMES;
  if (!eligible) {
    return {
      ...rest,
      username,
      year,
      eligible,
      busiestMonth: null,
      topRated: [],
      topPlatform: null,
      topGenre: null,
      longest: null,
      firstFinished: null,
      lastFinished: null,
      hoursBeat: null,
      played: [],
    };
  }
  return {
    ...rest,
    username,
    year,
    eligible,
    hoursBeat: hoursCompared >= WRAPPED_COMPARE_FROM ? rest.hoursBeat : null,
  };
};

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString("en-GB")} ${count === 1 ? one : many}`;

// Shared with the page, which draws the same picture in place.
export {
  formatWrappedHours as formatHours,
  wrappedMonthName as monthName,
  wrappedStats,
  type WrappedStat,
} from "@playrates/shared";
/** The year in a sentence, for a link preview: only what it has. */
export const wrappedSummary = (w: Wrapped): string => {
  const parts = [
    `${plural(w.gamesLogged, "game")} played`,
    ...(w.gamesFinished > 0
      ? [`${plural(w.gamesFinished, "game")} finished`]
      : []),
    ...(w.hoursPlayed > 0
      ? [
          `${formatWrappedHours(w.hoursPlayed)} ${w.hoursPlayed === 1 ? "hour" : "hours"}`,
        ]
      : []),
  ];
  const listed =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `${w.username}’s PlayRates Wrapped ${w.year}: ${listed}.`;
};

/** A rating as a member gave it: halves, or a mean to two places. */
export const formatRating = (rating: number): string =>
  String(Number(rating.toFixed(2)));

/** public.site_wrapped's answer. */
export interface SiteWrappedRow {
  members: number;
  totalMembers: number;
  gamesPlayed: number;
  gamesFinished: number;
  hoursPlayed: number | string | null;
  months: number[] | null;
  topGame: (WrappedGameRow & { members: number }) | null;
}

/** The whole site's year, for the email everyone gets. */
export interface SiteWrapped {
  /** Those with a game dated in the year: whose figures these are. */
  members: number;
  /** Everyone with an account. */
  totalMembers: number;
  gamesPlayed: number;
  gamesFinished: number;
  hoursPlayed: number;
  months: number[];
  topGame: (WrappedGame & { members: number }) | null;
}

export const toSiteWrapped = (row: SiteWrappedRow): SiteWrapped => ({
  members: Number(row.members),
  totalMembers: Number(row.totalMembers),
  gamesPlayed: Number(row.gamesPlayed),
  gamesFinished: Number(row.gamesFinished),
  hoursPlayed: Math.round(Number(row.hoursPlayed ?? 0)),
  months: row.months ?? Array.from({ length: 12 }, () => 0),
  topGame: orNull(row.topGame, (g) => ({
    ...toWrappedGame(g),
    members: Number(g.members),
  })),
});
