import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetJoinedFrom, joinedFrom, rememberJoinedFrom } from "./joinedFrom";

beforeEach(() => localStorage.clear());
afterEach(() => void vi.useRealTimers());

describe("where someone was when they joined", () => {
    it("is kept until the welcome has taken them back", () => {
        rememberJoinedFrom("/game/12/hades");
        expect(joinedFrom()).toBe("/game/12/hades");
        forgetJoinedFrom();
        expect(joinedFrom()).toBeNull();
    });

    it("isn't Home, the welcome or a page for signing in", () => {
        for (const path of ["/", "/welcome", "/join", "/login"]) {
            rememberJoinedFrom(path);
            expect(joinedFrom()).toBeNull();
        }
    });

    it("never leaves the site", () => {
        rememberJoinedFrom("//evil.example");
        rememberJoinedFrom("https://evil.example");
        expect(joinedFrom()).toBeNull();
    });

    it("is forgotten after a day", () => {
        vi.useFakeTimers();
        rememberJoinedFrom("/game/12/hades");
        vi.advanceTimersByTime(25 * 60 * 60 * 1000);
        expect(joinedFrom()).toBeNull();
    });

    it("reads nonsense as nothing", () => {
        rememberJoinedFrom("/game/12/hades");
        for (const key of Object.keys(localStorage))
            localStorage.setItem(key, "{nope");
        expect(joinedFrom()).toBeNull();
    });
});
