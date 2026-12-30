import { describe, expect, it } from "vitest";
import {
    GAMING_25_HEIGHTS,
    GAMING_25_PROMPT_HEIGHTS,
    aboutHeight,
    balance,
    gamesHeights,
    listsHeights,
    planProfile,
    promptHeights,
    reviewsHeights,
    type Part,
} from "./profileLayout";

const gaming25: Part = {
    key: "gaming_25",
    heights: GAMING_25_HEIGHTS,
    spans: true,
};
const wishlist: Part = {
    key: "wishlist",
    heights: gamesHeights(6),
    spans: true,
};
const list: Part = {
    key: "pinned_lists",
    heights: listsHeights(1),
    spans: false,
};
const review: Part = {
    key: "pinned_reviews",
    heights: reviewsHeights(1),
    spans: true,
};
const prompts: Part = {
    key: "pin_prompts",
    heights: promptHeights(2),
    spans: true,
};
const about = (lines: number, bio = "") =>
    aboutHeight({ bio, lines, links: 0 });

describe("planProfile", () => {
    // Four recently played and an About was the case that left a hole.
    it.each([1, 2, 3, 4])("keeps the About beside a row of %i", (games) => {
        const plan = planProfile({
            games: [games],
            side: about(1),
            parts: [gaming25],
            twoColumns: true,
        });
        expect(plan.wideGames).toBe(false);
        expect(plan.hasSide).toBe(true);
    });

    it("runs five or six across the page, with something to go under them", () => {
        const plan = (parts: Part[]) =>
            planProfile({
                games: [6],
                side: about(3),
                parts,
                twoColumns: true,
            });
        expect(plan([gaming25]).wideGames).toBe(true);
        expect(plan([]).wideGames).toBe(false);
    });

    it("keeps six beside the narrow column when it starts with Wrapped", () => {
        const plan = planProfile({
            games: [6],
            side: about(3),
            parts: [gaming25],
            twoColumns: true,
            besideGames: true,
        });
        expect(plan.wideGames).toBe(false);
        expect(plan.hasSide).toBe(true);
    });

    it("never puts the Gaming 25 in the narrow column", () => {
        for (const games of [0, 1, 3, 4, 6])
            for (const lines of [1, 8])
                expect(
                    planProfile({
                        games: [games],
                        side: about(lines),
                        parts: [gaming25, review, list, wishlist],
                        twoColumns: true,
                    }).side
                ).not.toContain("gaming_25");
    });

    it("keeps the way to start a Gaming 25 in the wide one", () => {
        const start = {
            ...gaming25,
            heights: GAMING_25_PROMPT_HEIGHTS,
            spans: false,
        };
        for (const lines of [1, 8]) {
            const plan = planProfile({
                games: [1],
                side: about(lines),
                parts: [start],
                twoColumns: true,
            });
            expect(plan.main).toEqual(["gaming_25"]);
        }
    });

    it("places every part once, whatever there is", () => {
        const every = [gaming25, review, list, wishlist, prompts];
        for (let mask = 0; mask < 32; mask++) {
            const parts = every.filter((_, i) => mask & (1 << i));
            for (const games of [0, 2, 4, 6]) {
                const { main, side, under } = planProfile({
                    games: [games],
                    side: about(2),
                    parts,
                    twoColumns: true,
                });
                expect([...main, ...side, ...under].sort()).toEqual(
                    parts.map((part) => part.key).sort()
                );
            }
        }
    });

    it("is one column in their own order on a phone", () => {
        expect(
            planProfile({
                games: [6],
                side: about(2),
                parts: [gaming25, wishlist],
                twoColumns: false,
            })
        ).toMatchObject({
            main: ["gaming_25", "wishlist"],
            side: [],
            under: [],
            wideGames: false,
        });
    });
});

describe("balance", () => {
    it("fills a short column before lengthening a long one", () => {
        expect(balance([list], { main: 600, side: 120 }).side).toEqual([
            "pinned_lists",
        ]);
        expect(balance([wishlist], { main: 300, side: 700 }).main).toEqual([
            "wishlist",
        ]);
    });

    it("goes under both, rather than leave a hole beside it", () => {
        expect(balance([gaming25], { main: 400, side: 120 }).under).toEqual([
            "gaming_25",
        ]);
    });
});

describe("aboutHeight", () => {
    it("is nothing for nobody's, and grows with what's in it", () => {
        expect(about(0)).toBe(0);
        expect(about(2)).toBeGreaterThan(about(1));
        expect(about(1, "Backlog of shame")).toBeGreaterThan(about(1));
    });
});
