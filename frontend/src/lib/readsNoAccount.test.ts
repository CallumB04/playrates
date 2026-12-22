import { describe, expect, it } from "vitest";
import { readsNoAccount } from "./readsNoAccount";

describe("readsNoAccount", () => {
    it("leaves the legal pages and a password reset alone", () => {
        for (const path of ["/privacy", "/terms/", "/reset-password"]) {
            expect(readsNoAccount(path)).toBe(true);
        }
    });

    it("counts everything else as reading the account", () => {
        for (const path of ["/", "/library", "/settings", "/join/confirmed"]) {
            expect(readsNoAccount(path)).toBe(false);
        }
    });
});
