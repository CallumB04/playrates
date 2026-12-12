import { describe, expect, it } from "vitest";
import type { Game, Genre, Platform, PlatformSystem } from "@playrates/shared";
import { buildGameFacts, hasFacts } from "./gameFacts";

const PLATFORMS: Platform[] = [
    { slug: "steam", displayName: "Steam", sortOrder: 1 },
    { slug: "xbox", displayName: "Xbox", sortOrder: 2 },
];

const GENRES: Genre[] = [
    { slug: "action", name: "Action" },
    { slug: "indie", name: "Indie" },
];

const game = (overrides: Partial<Game> = {}): Game =>
    ({
        id: 1,
        title: "Hollow Knight",
        coverUrl: null,
        releaseDate: "2017-02-24",
        platforms: ["steam"],
        genres: ["action"],
        developers: ["Team Cherry"],
        publishers: ["Team Cherry"],
        website: null,
        esrbRating: null,
        ...overrides,
    }) as Game;

const facts = (overrides: Partial<Game> = {}) =>
    buildGameFacts(game(overrides), PLATFORMS, GENRES);

describe("buildGameFacts", () => {
    it("formats the release date", () => {
        expect(facts().released).toBe("24 Feb 2017");
    });

    it("names platforms and genres, keeping their slugs for links", () => {
        const both = facts({ platforms: ["steam", "xbox"], genres: ["indie"] });
        expect(both.platforms).toEqual([
            { slug: "steam", name: "Steam" },
            { slug: "xbox", name: "Xbox" },
        ]);
        expect(both.genres).toEqual([{ slug: "indie", name: "Indie" }]);
    });

    it("names the consoles within families of more than one, in catalogue order", () => {
        const systems: PlatformSystem[] = [
            {
                slug: "playstation5",
                displayName: "PlayStation 5",
                platformSlug: "playstation",
                sortOrder: 10,
            },
            {
                slug: "playstation4",
                displayName: "PlayStation 4",
                platformSlug: "playstation",
                sortOrder: 20,
            },
            {
                slug: "steam",
                displayName: "Steam",
                platformSlug: "steam",
                sortOrder: 10,
            },
        ];
        const consoles = buildGameFacts(
            game({ systems: ["steam", "playstation4", "playstation5"] }),
            PLATFORMS,
            GENRES,
            systems
        ).consoles;

        expect(consoles).toEqual([
            {
                slug: "playstation5",
                name: "PlayStation 5",
                platform: "playstation",
            },
            {
                slug: "playstation4",
                name: "PlayStation 4",
                platform: "playstation",
            },
        ]);
    });

    it("has no consoles to name before the systems have loaded", () => {
        expect(facts({ systems: ["playstation5"] }).consoles).toEqual([]);
    });

    it("falls back to the slug when a genre is not in the lookup", () => {
        expect(facts({ genres: ["roguelike"] }).genres).toEqual([
            { slug: "roguelike", name: "roguelike" },
        ]);
    });

    it("still lists genres when the lookup has not loaded", () => {
        expect(buildGameFacts(game(), PLATFORMS, []).genres).toEqual([
            { slug: "action", name: "action" },
        ]);
    });

    it("has nothing to show for a game with no details", () => {
        const bare = facts({
            releaseDate: null,
            platforms: [],
            genres: [],
            developers: [],
            publishers: [],
        });
        expect(hasFacts(bare)).toBe(false);
        expect(hasFacts(facts())).toBe(true);
    });

    it("names each board's age rating it knows", () => {
        expect(facts({ esrbRating: "Everyone 10+" }).rated).toBe(
            "ESRB Everyone 10+"
        );
        expect(facts({ esrbRating: "Mature", pegiRating: "18" }).rated).toBe(
            "ESRB Mature · PEGI 18"
        );
        expect(facts({ esrbRating: null, pegiRating: "7" }).rated).toBe(
            "PEGI 7"
        );
        expect(facts({ esrbRating: null, pegiRating: null }).rated).toBeNull();
    });
});

describe("credits", () => {
    it("drops a publisher that only repeats the developer", () => {
        expect(facts().publishers).toEqual([]);
    });

    it("keeps a publisher that is someone else", () => {
        expect(
            facts({
                developers: ["FromSoftware"],
                publishers: ["Bandai Namco"],
            }).publishers
        ).toEqual(["Bandai Namco"]);
    });

    it("shows a website by host, not by its whole url", () => {
        expect(
            facts({ website: "https://www.hollowknight.com/some/path" }).website
        ).toEqual({
            href: "https://www.hollowknight.com/some/path",
            label: "hollowknight.com",
        });
    });

    it("falls back to the raw value when a website will not parse", () => {
        expect(facts({ website: "not a url" }).website?.label).toBe(
            "not a url"
        );
    });
});
