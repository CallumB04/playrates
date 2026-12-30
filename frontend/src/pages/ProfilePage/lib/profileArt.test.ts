import { describe, expect, it } from "vitest";
import { buildGame } from "../../../test/msw/handlers";
import { profileArt, suitsAnyone } from "./profileArt";

const wide = (id: number, rating: Parameters<typeof suitsAnyone>[0]) => ({
    ...buildGame({
        id,
        title: `Game ${id}`,
        coverUrl: `https://images.igdb.com/igdb/image/upload/t_cover_big/co${id}.jpg`,
        artworkUrl: `https://images.igdb.com/igdb/image/upload/t_1080p/ar${id}.jpg`,
    }),
    esrbRating: null,
    ...rating,
});

describe("suitsAnyone", () => {
    it.each([
        [{ esrbRating: "Teen" }, true],
        [{ esrbRating: "Mature" }, false],
        [{ esrbRating: "Teen", pegiRating: "18" }, false],
        [{ esrbRating: null, pegiRating: "12" }, true],
        [{ esrbRating: null, pegiRating: "16" }, false],
        [{ esrbRating: null, pegiRating: null }, false],
        [{}, false],
    ])("reads %j as %s", (rating, fits) =>
        expect(suitsAnyone(rating as never)).toBe(fits)
    );
});

describe("profileArt", () => {
    it("takes the background they chose, where they put it", () => {
        const art = profileArt(
            { gameId: 3, url: "https://x.test/a.jpg", position: 20 } as never,
            [wide(1, { esrbRating: "Teen" })],
            false
        );
        expect(art).toMatchObject({
            artworkUrl: "https://x.test/a.jpg",
            position: 20,
            artTone: "dark",
        });
    });

    it("passes over a game that isn't fit for a 13-year-old", () => {
        const games = [
            wide(1, { esrbRating: "Mature" }),
            wide(2, { esrbRating: "Everyone" }),
        ];
        expect(profileArt(null, games, false)?.id).toBe(2);
        expect(profileArt(null, games, true)?.id).toBe(1);
    });

    it("falls back to a cover's colours, with none of the wide art", () => {
        const art = profileArt(
            null,
            [wide(1, { esrbRating: "Mature" })],
            false
        );
        expect(art).toMatchObject({ id: 1, artworkUrl: null });
    });

    it("has nothing to show for someone with nothing", () => {
        expect(profileArt(null, [], false)).toBeUndefined();
    });
});
