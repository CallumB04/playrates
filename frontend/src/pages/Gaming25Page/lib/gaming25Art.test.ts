import { describe, expect, it } from "vitest";
import type { Gaming25Pick } from "@playrates/shared";
import { buildGame } from "../../../test/msw/handlers";
import { gaming25Art } from "./gaming25Art";

const pick = (
    category: Gaming25Pick["category"],
    id: number,
    wide = true
): Gaming25Pick => ({
    category,
    game: buildGame({
        id,
        coverUrl: `https://x.test/cover-${id}.jpg`,
        artworkUrl: wide ? `https://x.test/ar${id}.jpg` : null,
        esrbRating: "Mature",
    }),
});

describe("gaming25Art", () => {
    it("stands on the favourite, even one with only a cover", () => {
        const picks = [pick("best_story", 1), pick("all_time_favourite", 2, false)];
        expect(gaming25Art(picks, 0)?.id).toBe(2);
    });

    it("takes any of the rest with a wide picture when there's no favourite", () => {
        const picks = [
            pick("best_story", 1),
            pick("hidden_gem", 2, false),
            pick("comfort_game", 3),
        ];
        expect(gaming25Art(picks, 0)?.id).toBe(1);
        expect(gaming25Art(picks, 0.99)?.id).toBe(3);
    });

    it("has nothing for one not begun", () => {
        expect(gaming25Art([], 0.5)).toBeUndefined();
    });
});
