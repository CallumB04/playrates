import type {
    WrappedFinished,
    Wrapped,
    WrappedPlayed,
    WrappedRated,
} from "@playrates/shared";

export type SlideKind =
    | "intro"
    | "games"
    | "month"
    | "platform"
    | "genre"
    | "longest"
    | "finished"
    | "topRated"
    | "lowRated"
    | "end";

/** Whether a slide has anything to say. One with nothing would be a blank
 *  page in the middle of the story, so it's left out rather than shown
 *  empty. */
/**
 * The first and last games of the year: by when they were started in it,
 * from an API that says; by when they were finished before that. Null
 * where one game would be both, which says nothing the games slide didn't.
 */
export const firstAndLast = (
    w: Wrapped
): {
    first: WrappedFinished;
    last: WrappedFinished;
    by: "started" | "finished";
} | null => {
    const pair = (
        first: WrappedFinished | null | undefined,
        last: WrappedFinished | null | undefined,
        by: "started" | "finished"
    ) => (first && last && first.id !== last.id ? { first, last, by } : null);
    return w.firstStarted !== undefined
        ? pair(w.firstStarted, w.lastStarted, "started")
        : pair(w.firstFinished, w.lastFinished, "finished");
};

const HAS: Record<SlideKind, (w: Wrapped) => boolean> = {
    intro: () => true,
    games: (w) => w.gamesLogged > 0,
    month: (w) =>
        w.busiestMonth !== null &&
        w.months.length === 12 &&
        w.months.some((n) => n > 0),
    platform: (w) => !!w.topPlatform,
    genre: (w) => !!w.topGenre,
    longest: (w) => !!w.longest && w.longest.hours > 0,
    finished: (w) => firstAndLast(w) !== null,
    topRated: (w) => w.topRated.length > 0,
    lowRated: (w) => lowRated(w).length > 0,
    end: () => true,
};

const ORDER = Object.keys(HAS) as SlideKind[];

/** The story's slides, in order, without those it has nothing for. */
export const slidesFor = (w: Wrapped): SlideKind[] =>
    ORDER.filter((kind) => HAS[kind](w));

const MONTHS = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    timeZone: "UTC",
});

/** "March" for 3. */
export const monthName = (month: number): string =>
    MONTHS.format(Date.UTC(2000, month - 1, 1));

/** A swipe far enough, and more across than down, to mean a turn of the
 *  page rather than a scroll or a wobbly tap. */
const SWIPE_PX = 40;

export const swipeStep = (dx: number, dy: number): -1 | 0 | 1 => {
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return 0;
    return dx < 0 ? 1 : -1;
};

/** A tap on the left third goes back, anywhere else on: the right is
 *  where a thumb rests. */
export const tapStep = (x: number, left: number, width: number): -1 | 1 =>
    x - left < width / 3 ? -1 : 1;

/** Kept within the story: no going back before the first slide or on past
 *  the last. */
export const stepTo = (at: number, step: number, count: number): number =>
    Math.min(Math.max(at + step, 0), count - 1);

/** Hours as a whole number: a tenth of an hour is noise at this size. */
export const wholeHours = (hours: number): number => Math.round(hours);

/** The game whose art fills the screen behind a slide about one. */
export const artFor = (kind: SlideKind, w: Wrapped): string | null => {
    switch (kind) {
        case "longest":
            return w.longest?.coverUrl ?? null;
        case "finished":
            return firstAndLast(w)?.last.coverUrl ?? null;
        case "topRated":
            return w.topRated[0]?.coverUrl ?? null;
        case "lowRated":
            return lowRated(w)[0]?.coverUrl ?? null;
        default:
            return null;
    }
};

/** Most hours first, as the API sends them; a game with no hours keeps
 *  its place behind those with some. */
const byHours = (games: WrappedPlayed[]) =>
    [...games].sort((a, b) => (b.hours ?? -1) - (a.hours ?? -1));

/**
 * The games behind a slide's answer: the genre's under "Adventure", the
 * console's under "Steam", the month's under "February". Empty for a slide
 * about one game, or one that's about every game.
 */
export const gamesFor = (kind: SlideKind, w: Wrapped): WrappedPlayed[] => {
    switch (kind) {
        case "games": {
            // Where the hours went; with no hours logged, what was finished.
            const timed = byHours(w.played.filter((g) => (g.hours ?? 0) > 0));
            return timed.length > 0
                ? timed
                : w.played.filter((g) => g.finished);
        }
        case "month":
            return w.busiestMonth === null
                ? []
                : w.played.filter((g) => g.months.includes(w.busiestMonth!));
        case "platform":
            return w.topPlatform
                ? w.played.filter((g) =>
                      g.systems.includes(w.topPlatform!.slug)
                  )
                : [];
        case "genre":
            return w.topGenre
                ? w.played.filter((g) => g.genres.includes(w.topGenre!.slug))
                : [];
        default:
            return [];
    }
};

/** The covers on the wall behind a slide: its own games where it has
 *  enough to fill one, else the whole year's. None behind a slide that
 *  has one game's art instead. */
export const wallFor = (kind: SlideKind, w: Wrapped): string[] => {
    if (artFor(kind, w)) return [];
    const own = gamesFor(kind, w).flatMap((g) =>
        g.coverUrl ? [g.coverUrl] : []
    );
    if (own.length >= WALL_FROM) return own;
    return w.played.flatMap((g) => (g.coverUrl ? [g.coverUrl] : []));
};

/** Rated this or lower, a game didn't land: an 8 at the bottom of a
 *  year of 9s isn't one someone disliked. */
export const LOW_RATING = 6;

/** How many the lowest-rated slide lists, as the top-rated one does. */
const LOW_RATED = 5;

/** The games rated lowest, worst first, leaving out any already on the
 *  top-rated slide. */
export const lowRated = (w: Wrapped): WrappedRated[] => {
    const top = new Set(w.topRated.map((g) => g.id));
    return w.played
        .flatMap((g) =>
            g.rating !== null && g.rating <= LOW_RATING && !top.has(g.id)
                ? [
                      {
                          id: g.id,
                          title: g.title,
                          coverUrl: g.coverUrl,
                          rating: g.rating,
                      },
                  ]
                : []
        )
        .sort((a, b) => a.rating - b.rating || a.title.localeCompare(b.title))
        .slice(0, LOW_RATED);
};

const DAY = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
});

const DAY_YEAR = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});

/** "3 March" for a date in the Wrapped's year, "12 October 2025" for one
 *  outside it, as a first game can be started the year before. */
export const dayOf = (iso: string, year: number): string => {
    const at = new Date(`${iso}T00:00:00Z`);
    return (at.getUTCFullYear() === year ? DAY : DAY_YEAR).format(at);
};

/** Fewer covers than this make a wall of the same few repeated. */
export const WALL_FROM = 4;

/** Enough covers to tile a screen, going round again if there are few. */
export const fillWall = (covers: string[], tiles: number): string[] =>
    covers.length === 0
        ? []
        : Array.from({ length: tiles }, (_, i) => covers[i % covers.length]!);
