import { describe, expect, it } from "vitest";
import type { AdminAttention, AdminHealth } from "@playrates/shared";
import { attentionBySection, attentionWords, needsYou } from "./attention";

describe("attentionBySection", () => {
    it("adds the server's and the browsers' errors together under Health", () => {
        expect(
            attentionBySection({
                reports: 3,
                serverErrors: 2,
                clientErrors: 5,
                patchNotes: 1,
            })
        ).toEqual({ reports: 3, feedback: 0, health: 7, announcements: 1 });
    });

    it("counts nothing while the counts load", () => {
        expect(attentionBySection(undefined)).toEqual({
            reports: 0,
            feedback: 0,
            health: 0,
            announcements: 0,
        });
    });
});

describe("attentionWords", () => {
    it("says what each count is, one or many", () => {
        expect(attentionWords("reports", 1)).toBe("1 open report");
        expect(attentionWords("reports", 4)).toBe("4 open reports");
        expect(attentionWords("health", 1)).toBe("1 error in the last day");
        expect(attentionWords("health", 12)).toBe("12 errors in the last day");
        expect(attentionWords("announcements", 1)).toBe("1 thing to send");
        expect(attentionWords("announcements", 2)).toBe("2 things to send");
    });
});

describe("feedback waiting", () => {
    it("is counted, and is nothing from an API that has none", () => {
        const base = {
            reports: 0,
            serverErrors: 0,
            clientErrors: 0,
            patchNotes: 0,
        };
        expect(attentionBySection({ ...base, feedback: 2 }).feedback).toBe(2);
        expect(attentionBySection(base).feedback).toBe(0);
        expect(attentionWords("feedback", 2)).toBe("2 to read");
        expect(needsYou({ ...base, feedback: 2 }, undefined)).toEqual([
            {
                key: "feedback",
                count: 2,
                text: "pieces of feedback to read",
                to: "/admin/feedback",
            },
        ]);
    });
});

describe("needsYou", () => {
    const nothing: AdminAttention = {
        reports: 0,
        serverErrors: 0,
        clientErrors: 0,
        patchNotes: 0,
    };
    const health = (
        overrides: {
            database?: Partial<AdminHealth["database"]>;
            errors?: Partial<AdminHealth["errors"]>;
        } = {}
    ): AdminHealth => ({
        checkedAt: "2026-11-17T12:00:00Z",
        api: {
            ok: true,
            uptimeSeconds: 60,
            commit: null,
            region: null,
            node: "v22.0.0",
        },
        database: {
            ok: true,
            latencyMs: 40,
            error: null,
            ...overrides.database,
        },
        igdb: {
            configured: true,
            todayRequests: 3,
            todayFailures: 0,
            lastRequestAt: "2026-11-17T11:00:00Z",
            lastFailureAt: null,
            lastError: null,
        },
        errors: { last24h: 0, lastAt: null, ...overrides.errors },
    });

    it("is empty when nothing is waiting and everything answers", () => {
        expect(needsYou(nothing, health())).toEqual([]);
    });

    it("puts a system in trouble first, then errors, reports and patch notes", () => {
        const items = needsYou(
            { reports: 1, serverErrors: 2, clientErrors: 3, patchNotes: 4 },
            health({ database: { latencyMs: 2000 } })
        );
        expect(items.map((i) => i.key)).toEqual([
            "systems",
            "health",
            "reports",
            "announcements",
        ]);
        expect(items[0]).toMatchObject({
            text: "The database is slow to answer.",
            state: "slow",
        });
        expect(items[1]).toMatchObject({
            count: 5,
            text: "errors in the last day",
            detail: "2 from the API, 3 in browsers",
            to: "/admin/health",
        });
        expect(items[2]).toMatchObject({
            count: 1,
            text: "report to look at",
            to: "/admin/reports",
        });
        expect(items[3]).toMatchObject({
            count: 4,
            text: "patch notes entries to send",
            to: "/admin/announcements?view=patch-notes",
        });
    });

    it("reminds the admin to publish Wrapped from 1 December, before it opens and after", () => {
        expect(
            needsYou(
                { ...nothing, wrapped: { year: 2026, open: false } },
                undefined
            )
        ).toEqual([
            expect.objectContaining({
                key: "wrapped",
                text: "PlayRates Wrapped 2026 isn’t out yet",
                detail: "It can be published from 10 December",
                to: "/admin/announcements?view=wrapped",
            }),
        ]);
        expect(
            needsYou(
                { ...nothing, wrapped: { year: 2026, open: true } },
                undefined
            )[0]
        ).toMatchObject({
            detail: "Only admins can see it until it’s published",
        });
        expect(
            attentionBySection({
                ...nothing,
                patchNotes: 2,
                wrapped: { year: 2026, open: true },
            }).announcements
        ).toBe(3);
        // An API from before the manual send says nothing about it.
        expect(needsYou(nothing, undefined)).toEqual([]);
    });

    it("leaves failed requests to the errors row rather than the systems'", () => {
        const items = needsYou(
            { ...nothing, serverErrors: 12 },
            health({ errors: { last24h: 12 } })
        );
        expect(items).toEqual([
            expect.objectContaining({
                key: "health",
                text: "errors in the last day",
                detail: "From the API",
            }),
        ]);
    });

    it("says where the errors came from when it was one place", () => {
        expect(
            needsYou({ ...nothing, clientErrors: 1 }, undefined)[0]
        ).toMatchObject({
            text: "error in the last day",
            detail: "In browsers",
        });
    });

    it("still says the database is down when the counts can't load", () => {
        expect(
            needsYou(undefined, health({ database: { ok: false } }))
        ).toEqual([
            expect.objectContaining({
                key: "systems",
                text: "The database isn’t answering.",
                state: "down",
            }),
        ]);
    });

    it("gathers the threads nobody has answered, each opening its own", () => {
        const items = needsYou(
            {
                ...nothing,
                feedback: 1,
                threads: [
                    {
                        id: 4,
                        title: "Best boss?",
                        author: "bee",
                        createdAt: new Date().toISOString(),
                    },
                ],
            },
            undefined
        );
        expect(items.map((i) => i.key)).toEqual(["threads", "feedback"]);
        expect(items[0]).toMatchObject({
            count: 1,
            text: "community post with no replies",
            items: [
                {
                    text: "Best boss?",
                    detail: "bee, just now",
                    to: "/community/thread/4",
                },
            ],
        });
    });

    it("warns as the database fills up, worse from nine tenths", () => {
        const size = {
            bytes: 1,
            limit: 1,
            days: [],
            perDay: 1,
            fullOn: "2027-04-14",
        };
        expect(
            needsYou(
                { ...nothing, databaseFull: 0.849 },
                health({ database: { size } })
            )
        ).toEqual([
            {
                key: "database",
                text: "The database is 84% full",
                detail: "Full around 14 April 2027 at this pace",
                to: "/admin/health",
                state: "slow",
            },
        ]);
        expect(
            needsYou({ ...nothing, databaseFull: 0.9 }, undefined)[0]
        ).toMatchObject({ detail: undefined, state: "down" });
    });
});
