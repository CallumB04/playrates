import { describe, expect, it } from "vitest";
import { barsIn, pastBars } from "./pictureBars";

const W = 40;
const H = 100;

/** A picture drawn by saying how bright it is at each point. */
const draw = (at: (x: number, y: number) => number) => {
    const pixels: number[] = [];
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const v = at(x, y);
            pixels.push(v, v, v, 255);
        }
    return barsIn(pixels, W, H);
};

describe("barsIn", () => {
    it("finds a film's bars above and below", () => {
        expect(draw((_, y) => (y < 12 || y >= 88 ? 6 : 120))).toEqual({
            x: 0,
            y: 0.12,
        });
    });

    it("finds bars at the sides, inside any above and below", () => {
        expect(
            draw((x, y) => (x < 4 || x >= 36 || y < 10 || y >= 90 ? 0 : 90))
        ).toEqual({ x: 0.1, y: 0.1 });
    });

    it("leaves a picture without any", () => {
        expect(draw(() => 120)).toEqual({ x: 0, y: 0 });
        expect(draw(() => 0)).toEqual({ x: 0, y: 0 });
    });

    it("leaves a night sky, dark at one end only", () => {
        expect(draw((_, y) => (y < 15 ? 0 : 80))).toEqual({ x: 0, y: 0 });
    });

    it("leaves a logo on black, which it would cut", () => {
        expect(
            draw((x, y) => (y >= 15 && y < 85 && x > 15 && x < 25 ? 255 : 0))
        ).toEqual({ x: 0, y: 0 });
    });
});

describe("pastBars", () => {
    it("zooms until the bars are outside the frame", () => {
        expect(pastBars({ x: 0, y: 0.12 }, 30)).toEqual({
            scale: "1.329",
            objectPosition: "50% 30%",
        });
    });

    it("moves a picture held at its very top or foot off its bar", () => {
        const bars = { x: 0, y: 0.12 };
        expect(pastBars(bars, 0)?.objectPosition).toBe("50% 12%");
        expect(pastBars(bars, 100)?.objectPosition).toBe("50% 88%");
    });

    it("does nothing to a picture without bars", () => {
        expect(pastBars({ x: 0, y: 0 }, 30)).toBeUndefined();
    });
});
