import { describe, expect, it } from "vitest";
import { coverAt, placeAt, SNAP_MS, SPIN_MS, stripAt } from "./reelMotion";

describe("placeAt", () => {
    it("runs from the start, slows to its stop, then glides on to the pick", () => {
        const at = (ms: number) => placeAt(ms, 5, 50.3, 50);
        expect(at(0)).toBe(5);
        expect(at(-10)).toBe(5);
        expect(at(SPIN_MS)).toBeCloseTo(50.3);
        expect(at(SPIN_MS + SNAP_MS)).toBe(50);
        expect(at(SPIN_MS * 9)).toBe(50);
        // Most of the way in the first half, the last covers in the rest.
        expect(at(SPIN_MS / 2)).toBeGreaterThan(45);
        expect(at(SPIN_MS / 2)).toBeLessThan(49);
    });
});

describe("coverAt", () => {
    it("is biggest in the middle, with the rest moved aside for it", () => {
        expect(coverAt(5, 5)).toEqual({
            transform: "translateX(0.00%) scale(1.400)",
            opacity: "1.00",
            zIndex: "1",
        });
        expect(coverAt(8, 5).transform).toBe("translateX(20.00%) scale(1.000)");
        expect(coverAt(2, 5).transform).toBe(
            "translateX(-20.00%) scale(1.000)"
        );
        expect(coverAt(5, 5.5).opacity).toBe("0.80");
    });
});

describe("stripAt", () => {
    it("puts the cover it's at in the middle", () => {
        expect(stripAt(5)).toBe(
            "translateX(calc(-5 * (var(--w) + var(--gap)) - var(--w) / 2))"
        );
    });
});
