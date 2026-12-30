import { describe, expect, it } from "vitest";
import type { GameLogSummary } from "@playrates/shared";
import {
    buildGame,
    buildGameLog,
    buildShelfEntry,
} from "../../../test/msw/handlers";
import { alreadyThere, saveAll, toPicked } from "./useWelcomeShelf";

const logged = (status: string) =>
    ({ gameId: 1, logs: [{ id: 9, status }] }) as unknown as GameLogSummary;

describe("alreadyThere", () => {
    it("moves a game that was only waiting", () => {
        expect(alreadyThere(logged("wishlist"), "backlog")).toEqual({
            move: 9,
        });
        expect(alreadyThere(logged("backlog"), "played")).toEqual({ move: 9 });
    });

    it("never moves one back a shelf", () => {
        expect(alreadyThere(logged("played"), "backlog")).toBe("there");
        expect(alreadyThere(logged("backlog"), "wishlist")).toBe("there");
        expect(alreadyThere(logged("backlog"), "backlog")).toBe("there");
    });

    it("is nothing for a game they haven't logged", () => {
        expect(alreadyThere(undefined, "played")).toBeNull();
    });
});

describe("saveAll", () => {
    it("saves the rest when one is refused, and says which", async () => {
        const saved: number[] = [];
        const refused = await saveAll([1, 2, 3, 4, 5, 6], async (n) => {
            if (n === 2) throw new Error("no");
            saved.push(n);
        });
        expect(saved).toEqual([1, 3, 4, 5, 6]);
        expect(refused.map((r) => r.item)).toEqual([2]);
    });
});

describe("toPicked", () => {
    const entry = (createdAt: string) => {
        const log = { ...buildGameLog({ createdAt }), game: undefined };
        return { ...buildShelfEntry(), game: buildGame(), logs: [log] };
    };

    it("knows a game added today from one they've had a while", () => {
        expect(toPicked(entry(new Date().toISOString()))[0].fresh).toBe(true);
        expect(toPicked(entry("2024-01-01T00:00:00Z"))[0].fresh).toBe(false);
    });

    it("leaves out a game that's gone", () => {
        expect(
            toPicked({ ...entry("2024-01-01T00:00:00Z"), game: null as never })
        ).toEqual([]);
    });
});
