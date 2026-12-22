import { describe, expect, it } from "vitest";
import type { WishlistEntry } from "@playrates/shared";
import {
    buildShelfEntry,
    buildGameLog,
    buildGame,
} from "../../../test/msw/handlers";
import {
    moveTo,
    narrowWishlist,
    sortWishlist,
    wishlistFiltered,
} from "./wishlist";

describe("moveTo", () => {
    const order = [1, 2, 3, 4];

    it("moves a game to a place counted from 1", () => {
        expect(moveTo(order, 4, 1)).toEqual([4, 1, 2, 3]);
        expect(moveTo(order, 1, 3)).toEqual([2, 3, 1, 4]);
    });

    it("holds a place past either end to the end", () => {
        expect(moveTo(order, 2, 0)).toEqual([2, 1, 3, 4]);
        expect(moveTo(order, 2, 99)).toEqual([1, 3, 4, 2]);
    });

    it("leaves the order alone for its own place, or a game not in it", () => {
        expect(moveTo(order, 3, 3)).toBe(order);
        expect(moveTo(order, 9, 1)).toBe(order);
    });
});

describe("sortWishlist", () => {
    const entry = (
        id: number,
        title: string,
        releaseDate: string | null,
        createdAt: string
    ): WishlistEntry => ({
        ...buildShelfEntry([
            buildGameLog({
                id,
                gameId: id,
                status: "wishlist",
                createdAt,
                game: buildGame({ id, title, releaseDate }),
            }),
        ]),
        rank: id,
        consoles: [null],
    });
    const list = [
        entry(1, "Celeste", "2018-01-25", "2026-03-01T00:00:00Z"),
        entry(2, "Hades", null, "2026-05-01T00:00:00Z"),
        entry(3, "Animal Well", "2024-05-09", "2026-01-01T00:00:00Z"),
    ];
    const ids = (entries: WishlistEntry[]) => entries.map((e) => e.gameId);

    it("keeps its owner's order", () => {
        expect(sortWishlist(list, "rank")).toBe(list);
    });

    it("turns any order round, the owner's too", () => {
        expect(ids(sortWishlist(list, "rank", "asc"))).toEqual([3, 2, 1]);
        expect(ids(sortWishlist(list, "title", "asc"))).toEqual([2, 1, 3]);
        expect(ids(sortWishlist(list, "added", "asc"))).toEqual([3, 1, 2]);
    });

    it("puts the newest first, and a game with no date last", () => {
        expect(ids(sortWishlist(list, "added"))).toEqual([2, 1, 3]);
        expect(ids(sortWishlist(list, "released"))).toEqual([3, 1, 2]);
    });

    it("sorts by title, each keeping its rank", () => {
        const sorted = sortWishlist(list, "title");
        expect(ids(sorted)).toEqual([3, 1, 2]);
        expect(sorted.map((e) => e.rank)).toEqual([3, 1, 2]);
    });
});

describe("narrowWishlist", () => {
    const entry = (id: number, title: string, consoles: string[]) =>
        ({
            ...buildShelfEntry([
                buildGameLog({
                    id,
                    gameId: id,
                    status: "wishlist",
                    game: buildGame({ id, title }),
                }),
            ]),
            rank: id,
            consoles,
        }) as WishlistEntry;
    const list = [
        entry(1, "The Legend of Zelda", ["switch2"]),
        entry(2, "Hades II", ["steam", "switch2"]),
        entry(3, "Zelda: Echoes", ["steam"]),
    ];
    const ids = (entries: WishlistEntry[]) => entries.map((e) => e.gameId);

    it("keeps titles holding the search, whatever the case", () => {
        expect(ids(narrowWishlist(list, { q: "ZELDA" }))).toEqual([1, 3]);
    });

    it("ignores a search of only spaces", () => {
        expect(ids(narrowWishlist(list, { q: "   " }))).toEqual([1, 2, 3]);
    });

    it("narrows by genre", () => {
        const withGenres = list.map((e, i) => ({
            ...e,
            genres: i === 1 ? ["indie"] : [],
        }));
        expect(ids(narrowWishlist(withGenres, { genres: ["indie"] }))).toEqual([
            2,
        ]);
        // An API from before genres sends none, so nothing matches.
        expect(ids(narrowWishlist(list, { genres: ["indie"] }))).toEqual([]);
    });

    it("narrows to any of several consoles, or genres", () => {
        const withGenres = list.map((e, i) => ({
            ...e,
            genres: i === 0 ? ["rpg"] : i === 1 ? ["indie"] : [],
        }));
        expect(
            ids(narrowWishlist(withGenres, { genres: ["rpg", "indie"] }))
        ).toEqual([1, 2]);
        expect(ids(narrowWishlist(list, { consoles: [] })).length).toBe(
            list.length
        );
    });

    it("keeps only what the viewer has logged too", () => {
        expect(ids(narrowWishlist(list, { common: new Set([1, 3]) }))).toEqual([
            1, 3,
        ]);
    });

    it("counts as filtered with any filter on", () => {
        expect(wishlistFiltered({})).toBe(false);
        expect(wishlistFiltered({ q: "  " })).toBe(false);
        expect(wishlistFiltered({ genres: ["indie"] })).toBe(true);
    });

    it("narrows by console and search together", () => {
        expect(
            ids(narrowWishlist(list, { q: "zelda", consoles: ["steam"] }))
        ).toEqual([3]);
    });
});
