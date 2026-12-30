import { describe, expect, it } from "vitest";
import type { ThreadSubject } from "@playrates/shared";
import { trendingArt } from "./trendingArt";
import { unbroken } from "./unbroken";

const about = (game: object): ThreadSubject =>
    ({
        kind: "game",
        game: {
            id: 7,
            title: "Celeste",
            slug: "celeste",
            coverUrl: "https://img.test/cover.jpg",
            artworkUrl: "https://img.test/ar1cwx.jpg",
            hasSexualContent: false,
            ...game,
        },
    }) as ThreadSubject;

describe("trendingArt", () => {
    it("stands a game's thread on its wide art, soft for one rated 18 or a screenshot", () => {
        expect(trendingArt({ id: 1, subject: about({}) })).toMatchObject({
            cover: "https://img.test/cover.jpg",
            art: {
                id: 7,
                artworkUrl: "https://img.test/ar1cwx.jpg",
                soft: false,
            },
        });
        expect(
            trendingArt({ id: 1, subject: about({ mature: true }) }).art.soft
        ).toBe(true);
        const screenshot = about({ artworkUrl: "https://img.test/sc4k2.jpg" });
        expect(trendingArt({ id: 1, subject: screenshot }).art.soft).toBe(true);
    });

    it("has a drawn cover for a topic, and for a game with no picture", () => {
        const topic: ThreadSubject = { kind: "topic", topic: "retro" };
        expect(trendingArt({ id: 3, subject: topic })).toMatchObject({
            cover: expect.stringContaining("retro-1"),
            art: { id: -3, artworkUrl: null },
        });
        const bare = about({ coverUrl: null, artworkUrl: null });
        expect(trendingArt({ id: 3, subject: bare }).cover).toContain(
            "general-1"
        );
    });
});

describe("unbroken", () => {
    it("keeps a hyphenated word whole, and leaves other dashes be", () => {
        expect(unbroken("Best co-op of 2025-26?")).toBe(
            "Best co\u2011op of 2025-26?"
        );
    });
});
