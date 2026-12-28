import { describe, expect, it } from "vitest";
import { isProfilePath } from "./profilePaths";

describe("isProfilePath", () => {
    it.each([
        "/user/tester",
        "/user/tester/",
        "/user/tester/games",
        "/user/tester/gaming-25",
    ])("takes %s for a profile", (path) =>
        expect(isProfilePath(path)).toBe(true)
    );

    it.each([
        "/",
        "/user",
        "/user/tester/lists/12",
        "/user/tester/wrapped/2026",
        "/users/tester",
    ])("doesn't take %s for one", (path) =>
        expect(isProfilePath(path)).toBe(false)
    );
});
