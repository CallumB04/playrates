import { describe, expect, it } from "vitest";
import { owesWelcome } from "./owesWelcome";

const CHOSEN = "2026-09-25T09:00:00.000Z";

describe("owesWelcome", () => {
    it("greets an account that has never finished the welcome", () => {
        expect(
            owesWelcome({ onboardedAt: null, usernameChosenAt: CHOSEN }, false)
        ).toBe(true);
    });

    /* The once in "only the first time they log in". */
    it("does not greet an account that already has", () => {
        expect(
            owesWelcome(
                {
                    onboardedAt: "2026-09-25T10:00:00.000Z",
                    usernameChosenAt: CHOSEN,
                },
                false
            )
        ).toBe(false);
    });

    it("waits for the signup sheet to close", () => {
        expect(
            owesWelcome({ onboardedAt: null, usernameChosenAt: CHOSEN }, true)
        ).toBe(false);
    });

    /* A Google or Discord sign-up picks a name first, on the same page. */
    it("takes an account with no username of its own there too", () => {
        expect(
            owesWelcome({ onboardedAt: CHOSEN, usernameChosenAt: null }, false)
        ).toBe(true);
    });

    it("greets nobody who is signed out", () => {
        expect(owesWelcome(null, false)).toBe(false);
    });
});
