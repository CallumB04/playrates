import { describe, expect, it } from "vitest";
import type { AdminGameEvent } from "@playrates/shared";
import {
    gameEventMark,
    gameEventSummary,
    gameRunSummary,
} from "./gamePresentation";

const event = (overrides: Partial<AdminGameEvent>): AdminGameEvent => ({
    id: 1,
    kind: "game_added",
    group: "added",
    source: null,
    createdAt: "2026-09-26T10:00:00Z",
    game: {
        id: 4,
        title: "EA SPORTS FC 26",
        coverUrl: null,
        isTrending: false,
        igdbId: 99,
    },
    actorUsername: null,
    data: {},
    ...overrides,
});

describe("gameEventSummary", () => {
    it("names the game that arrived", () => {
        expect(gameEventSummary(event({}))).toEqual({
            title: "EA SPORTS FC 26",
            text: "arrived in the catalogue",
        });
    });

    it("tells a first cover from a replacement", () => {
        expect(
            gameEventSummary(
                event({ kind: "box_art_updated", data: { hadOne: false } })
            ).text
        ).toBe("got its cover");
        expect(
            gameEventSummary(
                event({ kind: "box_art_updated", data: { hadOne: true } })
            ).text
        ).toBe("got a new cover");
    });

    it("keeps the title the event recorded once the game is gone", () => {
        expect(
            gameEventSummary(
                event({
                    game: null,
                    kind: "trending_set",
                    data: { title: "Old Game" },
                })
            ).title
        ).toBe("Old Game");
    });

    it("says what a search brought back from IGDB", () => {
        expect(
            gameEventSummary(
                event({
                    kind: "search_pull",
                    group: "pulls",
                    game: null,
                    data: { term: "fc 26", fetched: 20, added: 3 },
                })
            ).text
        ).toBe(
            "A search for “fc 26” asked IGDB and brought back 20 games, 3 new"
        );
    });

    it("gives the reason a backfill failed", () => {
        expect(
            gameEventSummary(
                event({
                    kind: "details_backfill_failed",
                    data: { error: "IGDB responded 429" },
                })
            ).text
        ).toBe("couldn’t fetch its details: IGDB responded 429");
    });
});

describe("gameEventMark", () => {
    it("marks a failed pull as a failure, whatever its kind", () => {
        expect(
            gameEventMark(
                event({
                    kind: "manual_pull",
                    group: "pulls",
                    data: { failed: true },
                })
            )?.label
        ).toBe("Failed");
    });

    it("marks a game put on the trending rail in ember", () => {
        expect(
            gameEventMark(event({ kind: "trending_set", group: "controls" }))
                ?.className
        ).toBe("text-flame");
    });

    it("leaves ordinary arrivals alone", () => {
        expect(gameEventMark(event({}))).toBeNull();
    });
});

describe("gameRunSummary", () => {
    it.each([
        ["game_added", {}, "40+ games arrived in the catalogue"],
        ["search_pull", {}, "40+ searches asked IGDB"],
        ["search_pull", { failed: true }, "40+ searches couldn’t reach IGDB"],
        ["manual_pull", {}, "40+ pulls fetched games from IGDB"],
        ["manual_pull", { failed: true }, "40+ pulls stopped early"],
        ["details_resynced", {}, "40+ games were re-synced"],
        ["details_resynced", { ok: false }, "40+ games couldn’t be re-synced"],
        ["new_kind", {}, "40+ games new kind"],
    ])("words many of %s as one", (kind, data, expected) => {
        const { count, text } = gameRunSummary(event({ kind, data }), "40+");
        expect(`${count} ${text}`).toBe(expected);
    });
});
