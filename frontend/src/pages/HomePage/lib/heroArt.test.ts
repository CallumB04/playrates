import { describe, expect, it } from "vitest";
import { artOfTheDay, shelfArt, toneFor, type HeroGame } from "./heroArt";

const game = (extra: Partial<HeroGame> = {}): HeroGame => ({
    id: 1,
    title: "Hades",
    coverUrl: "https://x.test/cover.jpg",
    artworkUrl: "https://x.test/wide.jpg",
    ...extra,
});

describe("toneFor", () => {
    it("is dark until a picture is known to be pale", () => {
        expect(toneFor(game())).toBe("dark");
        expect(toneFor(game({ artTone: "dark" }))).toBe("dark");
        expect(toneFor(game({ artTone: "light" }))).toBe("page");
    });

    it("is dark over a cover standing in for a picture, and the page with neither", () => {
        const cover = "https://x.test/cover.jpg";
        expect(toneFor(game({ artworkUrl: cover, artTone: "light" }))).toBe(
            "dark"
        );
        expect(toneFor(game({ artworkUrl: null, coverUrl: null }))).toBe(
            "page"
        );
        expect(toneFor(undefined)).toBe("page");
    });
});

describe("artOfTheDay", () => {
    it("goes round the games with a wide picture, one a day", () => {
        const games = [
            game({ id: 1 }),
            game({ id: 2, artworkUrl: null }),
            game({ id: 3 }),
        ];
        const on = (day: string) => artOfTheDay(games, new Date(day))?.id;
        expect(new Set([on("2026-12-28"), on("2026-12-29")])).toEqual(
            new Set([1, 3])
        );
        expect(on("2026-12-28T01:00Z")).toBe(on("2026-12-28T22:00Z"));
        expect(artOfTheDay([game({ artworkUrl: null })])).toBeUndefined();
    });
});

describe("shelfArt", () => {
    const at = (name: string) =>
        game({ artworkUrl: `https://images.igdb.com/t_1080p/${name}.jpg` });

    it("prefers drawn art to a screenshot", () => {
        expect(shelfArt([at("sc8e2l"), at("ar1cwx")])?.url).toMatch(/ar1cwx/);
        expect(shelfArt([at("sc8e2l"), at("sc1")])?.url).toMatch(/sc8e2l/);
    });

    it("stands a cover in for a missing wide picture, and has none with neither", () => {
        const cover = "https://x.test/cover.jpg";
        expect(shelfArt([game({ artworkUrl: null })])).toEqual({
            url: cover,
            soft: true,
        });
        expect(
            shelfArt([game({ artworkUrl: null, coverUrl: null })])
        ).toBeUndefined();
    });
});
