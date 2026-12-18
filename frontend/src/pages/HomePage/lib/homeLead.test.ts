import { describe, expect, it } from "vitest";
import { homeLead } from "./homeLead";

describe("homeLead", () => {
    it("gives it to the top card while nothing is being played", () => {
        expect(
            homeLead({ playingKnown: true, playingCount: 0, wrapped: true })
        ).toBe("top");
    });

    it("keeps it on the top card until what's being played is known", () => {
        expect(
            homeLead({ playingKnown: false, playingCount: 0, wrapped: true })
        ).toBe("top");
    });

    it("hands it to Wrapped while something is being played", () => {
        expect(
            homeLead({ playingKnown: true, playingCount: 2, wrapped: true })
        ).toBe("wrapped");
    });

    it("falls to the event when there's no Wrapped", () => {
        expect(
            homeLead({ playingKnown: true, playingCount: 1, wrapped: false })
        ).toBe("event");
    });
});
