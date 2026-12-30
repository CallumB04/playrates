import { describe, expect, it } from "vitest";
import { getProfileGamesPerPage } from "./friendRelation";
import {
    getLibraryGamesPerPage,
    getLibraryPageSize,
} from "../../LibraryPage/lib/gamesPerPage";

describe("games per page", () => {
    it("steps the profile grid at each breakpoint", () => {
        expect(getProfileGamesPerPage(1280)).toBe(27);
        expect(getProfileGamesPerPage(1279)).toBe(21);
        expect(getProfileGamesPerPage(1024)).toBe(21);
        expect(getProfileGamesPerPage(1023)).toBe(28);
        expect(getProfileGamesPerPage(768)).toBe(28);
        expect(getProfileGamesPerPage(767)).toBe(24);
    });

    /* Quantised to breakpoints rather than derived from the viewport: with a
       server-driven page, a continuous count refetches on every frame of a
       window drag and the page count shifts as you resize. */
    it("uses a fixed count per breakpoint", () => {
        expect(getLibraryGamesPerPage(1440)).toBe(28);
        expect(getLibraryGamesPerPage(1100)).toBe(21);
        expect(getLibraryGamesPerPage(800)).toBe(18);
        expect(getLibraryGamesPerPage(500)).toBe(12);
    });

    it("fills whole rows of the library's covers", () => {
        expect(getLibraryPageSize(1440) % 7).toBe(0);
        expect(getLibraryPageSize(1100) % 6).toBe(0);
        expect(getLibraryPageSize(800) % 4).toBe(0);
        expect(getLibraryPageSize(375) % 3).toBe(0);
    });

    it("never returns zero for a narrow viewport", () => {
        expect(getLibraryGamesPerPage(320)).toBeGreaterThanOrEqual(1);
    });
});
