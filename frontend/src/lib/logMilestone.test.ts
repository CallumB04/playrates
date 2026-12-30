import { describe, expect, it } from "vitest";
import { logMilestone } from "./logMilestone";

describe("logMilestone", () => {
    it("marks the first game, and leaves round numbers to the badges", () => {
        expect(logMilestone(1)).toBe("Your first game is on your shelves");
        for (const count of [2, 10, 100, 2000])
            expect(logMilestone(count)).toBeNull();
    });
});
