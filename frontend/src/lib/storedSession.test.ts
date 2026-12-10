import { afterEach, describe, expect, it } from "vitest";
import { readStoredSession } from "./storedSession";

afterEach(() => localStorage.clear());

describe("readStoredSession", () => {
    it("reads the sign-in Supabase keeps", () => {
        localStorage.setItem(
            "sb-abc-auth-token",
            JSON.stringify({ access_token: "t", user: { id: "u-1" } })
        );
        expect(readStoredSession()?.user.id).toBe("u-1");
    });

    it("finds none when nobody is signed in, or the key holds something else", () => {
        expect(readStoredSession()).toBeNull();
        localStorage.setItem("sb-abc-auth-token", "not json");
        expect(readStoredSession()).toBeNull();
        localStorage.setItem("sb-abc-auth-token", JSON.stringify({ user: {} }));
        expect(readStoredSession()).toBeNull();
    });
});
