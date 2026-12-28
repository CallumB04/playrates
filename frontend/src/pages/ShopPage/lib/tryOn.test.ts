import { describe, expect, it } from "vitest";
import { NOTHING_ON, tap } from "./tryOn";

const neon = { item: "frame_neon", group: "frame" } as const;
const pixel = { item: "frame_pixel", group: "frame" } as const;
const retro = { item: "theme_retro", group: "theme" } as const;

describe("tap", () => {
    it("wears one of each kind at once, the button about the last", () => {
        const both = tap(tap(NOTHING_ON, neon), retro);
        expect(both).toEqual({
            on: { frame: "frame_neon", theme: "theme_retro" },
            last: "theme_retro",
        });
        expect(tap(both, pixel).on.frame).toBe("frame_pixel");
    });

    it("takes it off again when it's tapped twice", () => {
        expect(tap(tap(NOTHING_ON, neon), neon)).toEqual(NOTHING_ON);
    });

    it("comes back to one still on, rather than taking it off", () => {
        const back = tap(tap(tap(NOTHING_ON, neon), retro), neon);
        expect(back.last).toBe("frame_neon");
        expect(back.on.theme).toBe("theme_retro");
    });

    it("leaves what isn't worn alone", () => {
        const goat = { item: "react_goat", group: "reaction" } as const;
        expect(tap(NOTHING_ON, goat)).toBe(NOTHING_ON);
    });
});
