import { describe, expect, it } from "vitest";
import { hasWideArt } from "./wideArt";

const igdb = (size: string, id: string) =>
    `https://images.igdb.com/igdb/image/upload/t_${size}/${id}.jpg`;

describe("hasWideArt", () => {
    it("knows a wide picture from the cover standing in for one", () => {
        const coverUrl = igdb("cover_big", "co1");
        expect(hasWideArt({ coverUrl, artworkUrl: igdb("1080p", "sc1") })).toBe(
            true
        );
        expect(hasWideArt({ coverUrl, artworkUrl: igdb("1080p", "co1") })).toBe(
            false
        );
        expect(hasWideArt({ coverUrl, artworkUrl: null })).toBe(false);
        expect(
            hasWideArt({ coverUrl: null, artworkUrl: igdb("1080p", "sc1") })
        ).toBe(true);
    });
});
