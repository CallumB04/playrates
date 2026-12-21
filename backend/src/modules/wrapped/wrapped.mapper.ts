import {
  WRAPPED_COMPARE_FROM,
  WRAPPED_MIN_GAMES,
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

/** Whole hours once there are enough that the tenth is noise. */
export const formatHours = (hours: number): string =>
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
export const monthName = (month: number): string => MONTHS[month - 1] ?? "";

/** The year in a sentence, for a link preview: only what it has. */
export const wrappedSummary = (w: Wrapped): string => {
  const parts = [
    `${plural(w.gamesLogged, "game")} played`,
    ...(w.gamesFinished > 0
      ? [`${plural(w.gamesFinished, "game")} finished`]
      : []),
    ...(w.hoursPlayed > 0
      ? [
          `${formatHours(w.hoursPlayed)} ${w.hoursPlayed === 1 ? "hour" : "hours"}`,
        ]
      : []),
  ];
  const listed =
    parts.length === 1
      ? parts[0]
      : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `${w.username}’s PlayRates Wrapped ${w.year}: ${listed}.`;
};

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
          value: formatHours(w.hoursPlayed),
          label: w.hoursPlayed === 1 ? "hour played" : "hours played",
        }
      : null,
    w.busiestMonth !== null
      ? {
          key: "busiest",
          value: monthName(w.busiestMonth),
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

/** A rating as a member gave it: halves, or a mean to two places. */
export const formatRating = (rating: number): string =>
  String(Number(rating.toFixed(2)));

/** public.site_wrapped's answer. */
export interface SiteWrappedRow {
  members: number;
  gamesPlayed: number;
  gamesFinished: number;
  hoursPlayed: number | string | null;
  months: number[] | null;
  topGame: (WrappedGameRow & { members: number }) | null;
}

/** The whole site's year, for the email everyone gets. */
export interface SiteWrapped {
  members: number;
  gamesPlayed: number;
  gamesFinished: number;
  hoursPlayed: number;
  months: number[];
  topGame: (WrappedGame & { members: number }) | null;
}

export const toSiteWrapped = (row: SiteWrappedRow): SiteWrapped => ({
  members: Number(row.members),
  gamesPlayed: Number(row.gamesPlayed),
  gamesFinished: Number(row.gamesFinished),
  hoursPlayed: Math.round(Number(row.hoursPlayed ?? 0)),
  months: row.months ?? Array.from({ length: 12 }, () => 0),
  topGame: orNull(row.topGame, (g) => ({
    ...toWrappedGame(g),
    members: Number(g.members),
  })),
});
