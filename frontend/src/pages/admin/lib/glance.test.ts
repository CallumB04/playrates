import { describe, expect, it } from "vitest";
import type { AdminGlance, AdminHealth } from "@playrates/shared";
import {
    announcementTile,
    databaseTile,
    emailTile,
    wrappedTile,
} from "./glance";

const glance = (over: Partial<AdminGlance> = {}): AdminGlance => ({
    emails: { sent: 12, capped: 0, failed: 0 },
    announcement: null,
    wrapped: null,
    ...over,
});

describe("the overview's tiles", () => {
    it("are dashes until they load", () => {
        const dash = { value: "–" };
        expect(databaseTile(undefined)).toEqual(dash);
        expect(emailTile(undefined, 80)).toEqual(dash);
        expect(announcementTile(undefined)).toEqual(dash);
    });

    it("say how full the database is", () => {
        const health = {
            database: { size: { bytes: 200 << 20, limit: 500 << 20 } },
        } as AdminHealth;
        expect(databaseTile(health)).toEqual({
            value: "40%",
            note: "of 500 MB",
        });
    });

    it("set emails against the cap, or say what went wrong with them", () => {
        expect(emailTile(glance(), 80)).toEqual({
            value: "12",
            note: "of 80 in 24 hours",
        });
        const emails = { sent: 80, capped: 3, failed: 0 };
        expect(emailTile(glance({ emails }), 80)).toEqual({
            value: "80",
            note: "3 held back",
            bad: true,
        });
        expect(
            emailTile(glance({ emails: { ...emails, failed: 2 } }), 80).note
        ).toBe("2 failed");
    });

    it("say who read the last announcement, if there's been one", () => {
        expect(announcementTile(glance()).note).toBe("None sent yet");
        const announcement = {
            title: "Hello",
            createdAt: "2026-12-20T12:00:00Z",
            recipientCount: 40,
            readCount: 30,
        };
        expect(announcementTile(glance({ announcement }))).toEqual({
            value: "75%",
            note: "30 of 40 read it",
        });
    });

    it("follow Wrapped from its date to who opened it", () => {
        const wrapped = {
            year: 2027,
            open: false,
            published: false,
            opened: 0,
        };
        expect(wrappedTile(wrapped).value).toBe("10 Dec");
        const out = { ...wrapped, open: true, published: true, opened: 1200 };
        expect(wrappedTile(out)).toEqual({ value: "1,200", note: "opened" });
        // Only counted from part way through the first one.
        expect(wrappedTile({ ...out, year: 2026 }).note).toBe(
            "opened since v1.2.2"
        );
    });
});
