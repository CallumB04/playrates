import { describe, expect, it } from "vitest";
import {
    ACTIVITY_KINDS,
    type AdminActivityEvent,
    type AdminActivityRun,
} from "@playrates/shared";
import { runSummary } from "./runSummary";

const run = (
    kind: string,
    count: number,
    data: AdminActivityEvent["data"] = {}
): AdminActivityRun => {
    const latest: AdminActivityEvent = {
        id: 1,
        kind,
        group: null,
        createdAt: "2026-09-26T10:00:00Z",
        actor: { id: "u1", username: "bee", avatarUrl: null, accent: "indigo" },
        game: null,
        subjectId: null,
        subjectUsername: null,
        excerpt: null,
        data,
    };
    return {
        latest,
        count,
        startedAt: latest.createdAt,
        samples: [latest],
    };
};

const words = (...args: Parameters<typeof run>) => {
    const { who, action, target, after } = runSummary(run(...args));
    return [who, action, target, after].filter(Boolean).join(" ");
};

describe("runSummary", () => {
    it.each([
        [
            "log_added",
            { status: "played", playedStatus: "finished" },
            "bee finished 14 games",
        ],
        [
            "log_added",
            { status: "backlog" },
            "bee added 14 games to their backlog",
        ],
        ["list_game_added", { name: "Cosy" }, "bee added 14 games to Cosy"],
        [
            "message_posted",
            { threadId: 4, threadTitle: "Best boss?" },
            "bee posted 14 messages in Best boss?",
        ],
        ["g25_picked", {}, "bee made 14 picks in their Gaming 25"],
        ["level_up", { level: 20 }, "bee went up 14 levels to level 20"],
        ["friend_requested", {}, "bee asked 14 people to be friends"],
        ["pick_used", {}, "bee used the game picker 14 times"],
        [
            "award_picked",
            { event: "The Game Awards" },
            "bee made 14 picks in The Game Awards",
        ],
    ])("says what a run of %s was", (kind, data, expected) => {
        expect(words(kind, 14, data)).toBe(expected);
    });

    it("says how many of every kind there is, and of one it doesn't know", () => {
        // Done once in a lifetime, or once a day.
        const once = [
            "signup",
            "onboarded",
            "account_deleted",
            "g25_completed",
            "streak_kept",
            "chest_opened",
            "setup_done",
            "referral_joined",
        ];
        for (const kind of ACTIVITY_KINDS.filter((k) => !once.includes(k))) {
            expect(words(kind, 14)).toContain("14 ");
            expect(words(kind, 14)).not.toContain("_");
            // Its own words, not the fallback's.
            expect(words(kind, 14)).not.toContain(kind.replace(/_/g, " "));
        }
        expect(words("new_kind", 2)).toBe("bee new kind 2 times");
    });
});
