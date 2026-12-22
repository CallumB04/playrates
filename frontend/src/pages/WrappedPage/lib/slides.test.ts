import { describe, expect, it } from "vitest";
import {
    buildWrapped,
    playedGame,
    wrappedGame as game,
} from "../../../test/wrapped";
import {
    artFor,
    dayOf,
    firstAndLast,
    lowRated,
    fillWall,
    gamesFor,
    monthName,
    slidesFor,
    stepTo,
    swipeStep,
    tapStep,
    wallFor,
    wholeHours,
} from "./slides";

describe("slidesFor", () => {
    it("tells the whole story when every figure is there", () => {
        expect(slidesFor(buildWrapped())).toEqual([
            "intro",
            "games",
            "month",
            "platform",
            "genre",
            "longest",
            "finished",
            "topRated",
            "lowRated",
            "end",
        ]);
    });

    it("leaves out every slide it has nothing for", () => {
        expect(
            slidesFor(
                buildWrapped({
                    gamesLogged: 0,
                    hoursPlayed: 0,
                    busiestMonth: null,
                    topPlatform: null,
                    topGenre: null,
                    longest: null,
                    firstFinished: null,
                    lastFinished: null,
                    topRated: [],
                    played: [],
                })
            )
        ).toEqual(["intro", "end"]);
    });

    it("skips the month chart without twelve months or any games in them", () => {
        expect(slidesFor(buildWrapped({ months: [1, 2] }))).not.toContain(
            "month"
        );
        expect(
            slidesFor(buildWrapped({ months: Array(12).fill(0) }))
        ).not.toContain("month");
    });

    it("skips a longest game with no hours", () => {
        expect(
            slidesFor(buildWrapped({ longest: { ...game(2), hours: 0 } }))
        ).not.toContain("longest");
    });

    it("skips first and last finished when they're the same game", () => {
        expect(
            slidesFor(
                buildWrapped({ firstFinished: game(3), lastFinished: game(3) })
            )
        ).not.toContain("finished");
        expect(slidesFor(buildWrapped({ lastFinished: null }))).not.toContain(
            "finished"
        );
    });
});

describe("artFor", () => {
    const w = buildWrapped();

    it("lights a slide about one game with that game's art", () => {
        expect(artFor("longest", w)).toBe("https://x.test/2.jpg");
        expect(artFor("finished", w)).toBe("https://x.test/4.jpg");
        expect(artFor("topRated", w)).toBe("https://x.test/1.jpg");
        expect(artFor("lowRated", w)).toBe("https://x.test/8.jpg");
    });

    it("leaves the rest, and a game with nothing, unlit", () => {
        expect(artFor("games", w)).toBeNull();
        expect(
            artFor(
                "longest",
                buildWrapped({
                    longest: null,
                    lastFinished: null,
                    topRated: [],
                })
            )
        ).toBeNull();
        expect(
            artFor("finished", buildWrapped({ lastFinished: null }))
        ).toBeNull();
        expect(artFor("topRated", buildWrapped({ topRated: [] }))).toBeNull();
    });
});

describe("navigation", () => {
    it("names a month in British English", () => {
        expect(monthName(1)).toBe("January");
        expect(monthName(12)).toBe("December");
    });

    it("turns on with a swipe across, and back with one the other way", () => {
        expect(swipeStep(-80, 5)).toBe(1);
        expect(swipeStep(80, 5)).toBe(-1);
    });

    it("ignores a short swipe and one more down than across", () => {
        expect(swipeStep(-20, 0)).toBe(0);
        expect(swipeStep(-60, 120)).toBe(0);
    });

    it("goes back from the left third and on from anywhere else", () => {
        expect(tapStep(50, 0, 300)).toBe(-1);
        expect(tapStep(150, 0, 300)).toBe(1);
        expect(tapStep(420, 300, 300)).toBe(1);
    });

    it("keeps within the first and last slides", () => {
        expect(stepTo(0, -1, 5)).toBe(0);
        expect(stepTo(4, 1, 5)).toBe(4);
        expect(stepTo(2, 1, 5)).toBe(3);
    });

    it("rounds hours to whole ones", () => {
        expect(wholeHours(312.4)).toBe(312);
        expect(wholeHours(0.6)).toBe(1);
    });
});

describe("gamesFor", () => {
    const ids = (kind: Parameters<typeof gamesFor>[0]) =>
        gamesFor(kind, buildWrapped()).map((g) => g.id);

    it("shows the games behind each answer", () => {
        expect(ids("games")).toEqual([2, 1, 5, 6]);
        expect(ids("month")).toEqual([2, 1, 5, 7]);
        expect(ids("platform")).toEqual([2, 1, 6, 7]);
        expect(ids("genre")).toEqual([2, 1, 6]);
    });

    it("shows what was finished when no hours were logged", () => {
        const w = buildWrapped();
        const untimed = buildWrapped({
            played: w.played.map((g) => ({ ...g, hours: null })),
        });
        expect(gamesFor("games", untimed).map((g) => g.id)).toEqual([2, 1]);
    });

    it("has none for a slide about one game, or with no answer", () => {
        expect(ids("longest")).toEqual([]);
        expect(ids("intro")).toEqual([]);
        const bare = buildWrapped({
            busiestMonth: null,
            topPlatform: null,
            topGenre: null,
        });
        expect(gamesFor("month", bare)).toEqual([]);
        expect(gamesFor("platform", bare)).toEqual([]);
        expect(gamesFor("genre", bare)).toEqual([]);
    });
});

describe("the wall of covers", () => {
    const cover = (id: number) => `https://x.test/${id}.jpg`;

    it("hangs a slide's own games where it has enough", () => {
        expect(wallFor("platform", buildWrapped())).toEqual(
            [2, 1, 6, 7].map(cover)
        );
    });

    it("falls back to the whole year's with too few, and none behind one game's art", () => {
        expect(wallFor("genre", buildWrapped())).toEqual(
            [2, 1, 5, 6, 7, 8].map(cover)
        );
        expect(wallFor("longest", buildWrapped())).toEqual([]);
    });

    it("goes round again to fill the screen, and stays empty with nothing", () => {
        expect(fillWall(["a", "b"], 5)).toEqual(["a", "b", "a", "b", "a"]);
        expect(fillWall([], 3)).toEqual([]);
    });
});

describe("lowRated", () => {
    const rated = (id: number, rating: number | null) =>
        playedGame(id, { rating });

    it("lists the games that didn't land, worst first", () => {
        const w = buildWrapped({
            topRated: [],
            played: [rated(1, 6), rated(2, 3), rated(3, 6.5), rated(4, null)],
        });
        expect(lowRated(w).map((g) => [g.id, g.rating])).toEqual([
            [2, 3],
            [1, 6],
        ]);
    });

    it("leaves out a game already on the top-rated slide, and stops at five", () => {
        const w = buildWrapped({
            topRated: [{ ...game(1), rating: 5 }],
            played: [1, 2, 3, 4, 5, 6, 7].map((id) => rated(id, id % 5)),
        });
        expect(lowRated(w).map((g) => g.id)).toEqual([5, 6, 2, 7, 3]);
    });

    it("has nothing to say about a year of games liked", () => {
        expect(
            lowRated(buildWrapped({ played: [rated(1, 8), rated(2, 9)] }))
        ).toEqual([]);
    });
});

describe("dayOf", () => {
    it("gives a day in the year without it, and one outside with it", () => {
        expect(dayOf("2026-03-04", 2026)).toBe("4 March");
        expect(dayOf("2025-10-12", 2026)).toBe("12 October 2025");
    });
});

describe("firstAndLast", () => {
    const started = (id: number, on: string) => ({
        ...game(id),
        startedOn: on,
        finishedOn: null,
    });

    /* "First: started 24 November 2025" was the first finished, begun the
       year before. */
    it("goes by what was started in the year, where the API says", () => {
        const w = buildWrapped({
            firstStarted: started(4, "2026-01-03"),
            lastStarted: started(5, "2026-12-01"),
        });
        const pair = firstAndLast(w)!;
        expect(pair.by).toBe("started");
        expect([pair.first.id, pair.last.id]).toEqual([4, 5]);
    });

    it("goes by finishes from an API without starts", () => {
        expect(firstAndLast(buildWrapped())?.by).toBe("finished");
    });

    it("has nothing when one game is both", () => {
        const one = started(4, "2026-01-03");
        expect(
            firstAndLast(buildWrapped({ firstStarted: one, lastStarted: one }))
        ).toBeNull();
    });
});
