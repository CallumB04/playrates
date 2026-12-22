import { describe, expect, it } from "vitest";
import type { PlatformSystem } from "@playrates/shared";
import { consolesIn } from "./consoles";

const system = (slug: string, platformSlug: string): PlatformSystem => ({
    slug,
    displayName: slug,
    platformSlug,
    sortOrder: 1,
});

const SYSTEMS = [
    system("snes", "nintendo"),
    system("nintendo-64", "nintendo"),
    system("nintendo-switch", "nintendo-switch"),
];

describe("consolesIn", () => {
    it("offers the machines within the chosen family, in order", () => {
        expect(consolesIn(SYSTEMS, "nintendo").map((s) => s.slug)).toEqual([
            "snes",
            "nintendo-64",
        ]);
    });

    it("offers nothing for a family that is one machine", () => {
        expect(consolesIn(SYSTEMS, "nintendo-switch")).toEqual([]);
    });

    it("offers nothing before a family is chosen", () => {
        expect(consolesIn(SYSTEMS, "")).toEqual([]);
    });
});
