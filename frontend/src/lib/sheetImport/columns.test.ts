import { describe, expect, it } from "vitest";
import type { PlatformSystem } from "@playrates/shared";
import {
    asStatus,
    distinctValues,
    guessMapping,
    guessStatus,
    guessSystem,
} from "./columns";

const system = (slug: string, displayName: string): PlatformSystem => ({
    slug,
    displayName,
    platformSlug: slug,
    sortOrder: 0,
});
const systems = [
    system("playstation5", "PlayStation 5"),
    system("nintendo-switch", "Nintendo Switch"),
    system("other-pc", "Other PC"),
    system("steam", "Steam"),
];

describe("guessMapping", () => {
    it("knows columns by the names other sites give them", () => {
        expect(
            guessMapping([
                "Game Name",
                "My Rating",
                "Platform",
                "Playtime",
                "Date Started",
                "Completed On",
                "Status",
                "Notes",
            ])
        ).toEqual([
            "title",
            "rating",
            "platform",
            "hours",
            "started",
            "finished",
            "status",
            null,
        ]);
    });

    it("gives each field to one column only", () => {
        expect(guessMapping(["Name", "Title"])).toEqual(["title", null]);
    });
});

describe("statuses", () => {
    it("guesses where each word goes, played when it's unknown", () => {
        expect(guessStatus("Beaten")).toBe("finished");
        expect(guessStatus("100%")).toBe("mastered");
        expect(guessStatus("On hold")).toBe("shelved");
        expect(guessStatus("Plan to play")).toBe("backlog");
        expect(guessStatus("In progress")).toBe("playing");
        expect(guessStatus("Want")).toBe("wishlist");
        expect(guessStatus("Meh")).toBe("played");
    });

    it("puts an ending on the played shelf, and skipping nowhere", () => {
        expect(asStatus("mastered")).toEqual({
            status: "played",
            playedStatus: "mastered",
        });
        expect(asStatus("backlog")).toEqual({
            status: "backlog",
            playedStatus: null,
        });
        expect(asStatus("skip")).toBeNull();
    });
});

describe("guessSystem", () => {
    it("knows consoles by their names, slugs and short names", () => {
        expect(guessSystem("PlayStation 5", systems)).toBe("playstation5");
        expect(guessSystem("PS5", systems)).toBe("playstation5");
        expect(guessSystem("switch", systems)).toBe("nintendo-switch");
    });

    it("puts PC games on Steam, or on Other PC where there's no Steam", () => {
        expect(guessSystem("PC", systems)).toBe("steam");
        expect(guessSystem("Windows", systems.slice(0, 3))).toBe("other-pc");
    });

    it("has none for a word it doesn't know, or a console that isn't here", () => {
        expect(guessSystem("Toaster", systems)).toBeNull();
        expect(guessSystem("N64", systems)).toBeNull();
        expect(guessSystem("  ", systems)).toBeNull();
    });
});

describe("distinctValues", () => {
    it("lists a column's values, most common first, without blanks", () => {
        expect(
            distinctValues(
                [
                    ["a", "PS5"],
                    ["b", ""],
                    ["c", "PC"],
                    ["d", "PC"],
                ],
                1
            )
        ).toEqual(["PC", "PS5"]);
    });
});
