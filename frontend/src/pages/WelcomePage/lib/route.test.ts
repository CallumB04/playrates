import { describe, expect, it } from "vitest";
import {
    isFurther,
    progressAt,
    resumeAt,
    stepAfter,
    stepBefore,
} from "./route";

describe("the way through the welcome", () => {
    it("goes a different way for each answer, and the same way at the end", () => {
        expect(stepAfter("question", "played")).toBe("played");
        expect(stepAfter("question", "backlog")).toBe("backlog");
        expect(stepAfter("question", "new")).toBe("genres");
        expect(stepAfter("question", "around")).toBe("played");
        for (const last of ["played_rate", "spin", "wishlist"] as const) {
            const aim =
                last === "spin"
                    ? "backlog"
                    : last === "wishlist"
                      ? "new"
                      : "played";
            expect(stepAfter(last, aim)).toBe("look");
        }
    });

    it("goes back the way it came, and no further than either end", () => {
        expect(stepBefore("look", "backlog")).toBe("spin");
        expect(stepBefore("question", "played")).toBe("question");
        expect(stepAfter("finish", "played")).toBe("finish");
    });

    it("is picked up where it was left, or from the top if that's another way's step", () => {
        expect(resumeAt({ aim: "new", step: "wishlist", genres: [] })).toBe(
            "wishlist"
        );
        expect(resumeAt({ aim: "new", step: "spin", genres: [] })).toBe(
            "question"
        );
        expect(resumeAt({ aim: null, step: "look", genres: [] })).toBe(
            "question"
        );
    });

    it("keeps only a step further on", () => {
        expect(isFurther("look", "played", "played")).toBe(true);
        expect(isFurther("played", "look", "played")).toBe(false);
    });

    it("fills the bar step by step, starting with some", () => {
        expect(progressAt("question", null)).toBeGreaterThan(0);
        expect(progressAt("look", "new")).toBeGreaterThan(
            progressAt("wishlist", "new")
        );
        expect(progressAt("finish", "new")).toBe(1);
    });
});
