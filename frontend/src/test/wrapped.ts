import type { Wrapped, WrappedPlayed } from "@playrates/shared";

/** A game as Wrapped has it, its cover named after its id. */
export const wrappedGame = (
    id: number,
    coverUrl: string | null = `https://x.test/${id}.jpg`
) => ({
    id,
    title: `Game ${id}`,
    coverUrl,
});

/** A game of the year: an RPG on a PS5 in March unless told otherwise. */
export const playedGame = (
    id: number,
    overrides: Partial<WrappedPlayed> = {}
): WrappedPlayed => ({
    ...wrappedGame(id),
    hours: 40 - id,
    rating: 8,
    finished: false,
    months: [3],
    systems: ["ps5"],
    genres: ["rpg"],
    ...overrides,
});

/** A full year: every slide has something to show. */
export const buildWrapped = (overrides: Partial<Wrapped> = {}): Wrapped => ({
    username: "tester",
    year: 2026,
    eligible: true,
    gamesLogged: 24,
    gamesFinished: 6,
    hoursPlayed: 312.4,
    months: [1, 2, 6, 0, 1, 2, 3, 1, 2, 3, 2, 1],
    busiestMonth: 3,
    topRated: [{ ...wrappedGame(1), rating: 9.5 }],
    topPlatform: { slug: "ps5", name: "PlayStation 5", games: 12 },
    topGenre: { slug: "rpg", name: "Role-playing", games: 9 },
    longest: { ...wrappedGame(2), hours: 86 },
    firstFinished: {
        ...wrappedGame(3),
        startedOn: "2026-01-04",
        finishedOn: "2026-02-11",
    },
    lastFinished: {
        ...wrappedGame(4),
        startedOn: "2026-11-20",
        finishedOn: "2026-12-02",
    },
    hoursBeat: 82,
    played: [
        playedGame(2, { hours: 86, finished: true }),
        playedGame(1, { finished: true }),
        playedGame(5, { genres: ["shooter"], systems: ["pc"] }),
        playedGame(6, { months: [7] }),
        playedGame(7, { hours: null, genres: [] }),
        playedGame(8, {
            hours: null,
            rating: 4,
            months: [],
            systems: [],
            genres: [],
        }),
    ],
    ...overrides,
});
