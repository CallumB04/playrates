import { describe, expect, it } from "vitest";
import {
    fromPlainText,
    REVIEW_MAX_CHARS,
    type RichTextDoc,
} from "@playrates/shared";
import {
    achievementFraction,
    emptyDraft,
    fieldsFor,
    HOURS_HINT,
    logReducer,
    reviewLength,
    toGameLogInput,
    toReviewInput,
    validateDraft,
    type LogDraft,
} from "./logEditorReducer";

const draft = (overrides: Partial<LogDraft> = {}): LogDraft => ({
    ...emptyDraft,
    status: "played",
    ...overrides,
});

describe("logReducer", () => {
    it("clears the substatus when the status can no longer carry one", () => {
        const played = draft({ status: "played", playedStatus: "mastered" });
        const next = logReducer(played, { type: "status", value: "backlog" });

        expect(next.status).toBe("backlog");
        expect(next.playedStatus).toBeNull();
    });

    it("keeps the substatus while the log stays played", () => {
        const played = draft({ status: "played", playedStatus: "mastered" });
        const next = logReducer(played, { type: "status", value: "played" });
        expect(next.playedStatus).toBe("mastered");
    });

    it("sets the substatus on its own", () => {
        const next = logReducer(draft({ status: "played" }), {
            type: "playedStatus",
            value: "shelved",
        });
        expect(next.playedStatus).toBe("shelved");
    });

    it("sets and clears the rating", () => {
        const rated = logReducer(emptyDraft, { type: "rating", value: 7.5 });
        expect(rated.rating).toBe(7.5);
        expect(
            logReducer(rated, { type: "rating", value: null }).rating
        ).toBeNull();
    });

    it("takes a rated game as played, unless a status was chosen", () => {
        const rate = { type: "rating", value: 8 } as const;
        expect(logReducer(emptyDraft, rate).status).toBe("played");
        expect(logReducer(draft({ status: "playing" }), rate).status).toBe(
            "playing"
        );
        const cleared = { type: "rating", value: null } as const;
        expect(logReducer(emptyDraft, cleared).status).toBeNull();
    });

    it("sets one text field without disturbing the rest", () => {
        const next = logReducer(draft({ hoursPlayed: "12" }), {
            type: "set",
            field: "platform",
            value: "steam",
        });
        expect(next.platform).toBe("steam");
        expect(next.hoursPlayed).toBe("12");
    });

    it("returns a new object rather than mutating the draft", () => {
        const before = draft({ status: "played", playedStatus: "mastered" });
        const next = logReducer(before, { type: "status", value: "backlog" });
        expect(next).not.toBe(before);
        expect(before.playedStatus).toBe("mastered");
    });

    it("hydrates a blank draft when there is no log, keeping the review", () => {
        const next = logReducer(draft({ status: "played", rating: 9 }), {
            type: "hydrate",
            log: null,
            review: {
                body: "Half-written.",
                isPublic: false,
                containsSpoilers: true,
            },
        });

        expect(next.status).toBe(emptyDraft.status);
        expect(next.rating).toBeNull();
        expect(next.reviewDoc).toEqual(fromPlainText("Half-written."));
        expect(next.reviewIsPublic).toBe(false);
        expect(next.reviewSpoilers).toBe(true);
    });

    it("defaults a new review to public when there is none to hydrate", () => {
        const next = logReducer(emptyDraft, { type: "hydrate", log: null });
        expect(next.reviewSpoilers).toBe(false);
        expect(next.reviewDoc).toBeNull();
        expect(next.reviewIsPublic).toBe(true);
    });

    it("hydrates a log whose optional fields are all empty", () => {
        const next = logReducer(emptyDraft, {
            type: "hydrate",
            log: {
                id: 2,
                gameId: 9,
                status: "backlog",
                playedStatus: null,
                rating: null,
                hoursPlayed: null,
                hoursToBeat: null,
                startDate: null,
                finishDate: null,
                platform: null,
                system: null,
                achievementsTotal: null,
                achievementsCompleted: null,
                hype: 3,
                createdAt: "2026-01-01T00:00:00Z",
                updatedAt: "2026-01-01T00:00:00Z",
            },
        });

        expect(next).toMatchObject({
            hype: 3,
            status: "backlog",
            playedStatus: null,
            rating: null,
            hoursPlayed: "",
            hoursToBeat: "",
            startDate: "",
            finishDate: "",
            platform: "",
            achievementsTotal: "",
            achievementsCompleted: "",
        });
    });

    it("hydrates from an existing log and its review", () => {
        const next = logReducer(emptyDraft, {
            type: "hydrate",
            log: {
                id: 1,
                gameId: 7,
                status: "played",
                playedStatus: "finished",
                rating: 8.25,
                hoursPlayed: 52.5,
                hoursToBeat: null,
                startDate: "2026-01-02",
                finishDate: null,
                platform: "steam",
                system: "steam",
                achievementsTotal: 52,
                achievementsCompleted: 46,
                createdAt: "",
                updatedAt: "",
            },
            review: { body: "Good.", isPublic: false, containsSpoilers: false },
        });

        expect(next).toMatchObject({
            status: "played",
            playedStatus: "finished",
            rating: 8.25,
            hoursPlayed: "52.5",
            hoursToBeat: "",
            startDate: "2026-01-02",
            finishDate: "",
            platform: "steam",
            system: "steam",
            reviewDoc: fromPlainText("Good."),
            reviewIsPublic: false,
        });
    });

    it("hydrating a brand-new log keeps any review already written", () => {
        const next = logReducer(draft({ hoursPlayed: "99" }), {
            type: "hydrate",
            log: null,
            review: {
                body: "Draft note",
                isPublic: true,
                containsSpoilers: false,
            },
        });
        expect(next.hoursPlayed).toBe("");
        expect(next.reviewDoc).toEqual(fromPlainText("Draft note"));
    });
});

describe("toGameLogInput", () => {
    it("turns blank fields into nulls rather than zeroes", () => {
        const input = toGameLogInput(draft({ status: "backlog" }));

        expect(input).toMatchObject({
            status: "backlog",
            hoursPlayed: null,
            hoursToBeat: null,
            startDate: null,
            finishDate: null,
            platform: null,
            system: null,
            achievementsCompleted: null,
            achievementsTotal: null,
        });
    });

    it("sends hype for a backlog log only", () => {
        expect(toGameLogInput(draft({ status: "backlog", hype: 4 })).hype).toBe(
            4
        );
        expect(
            toGameLogInput(draft({ status: "playing", hype: 4 })).hype
        ).toBeNull();
    });

    // Moving off the backlog by mistake and back again loses nothing.
    it("keeps hype in the draft through a change of status", () => {
        const hyped = logReducer(draft({ status: "backlog" }), {
            type: "hype",
            value: 5,
        });
        const away = logReducer(hyped, { type: "status", value: "playing" });
        const back = logReducer(away, { type: "status", value: "backlog" });
        expect(back.hype).toBe(5);
    });

    it("drops a substatus the status cannot carry", () => {
        const input = toGameLogInput(
            draft({ status: "wishlist", playedStatus: "mastered" })
        );
        expect(input.playedStatus).toBeNull();
    });

    it("keeps a zero, which is a real value", () => {
        const input = toGameLogInput(draft({ hoursPlayed: "0", rating: 0 }));
        expect(input.hoursPlayed).toBe(0);
        expect(input.rating).toBe(0);
    });

    it("rejects a half-typed date rather than sending it", () => {
        const input = toGameLogInput(draft({ startDate: "2026-01" }));
        expect(input.startDate).toBeNull();
    });
});

describe("validateDraft", () => {
    it("catches more achievements completed than exist", () => {
        expect(
            validateDraft(
                draft({ achievementsCompleted: "60", achievementsTotal: "52" })
            )
        ).toMatchObject({
            about: "details",
            message: expect.stringMatching(/exceed/i),
        });
    });

    it("catches a finish date before the start", () => {
        expect(
            validateDraft(
                draft({ startDate: "2026-02-11", finishDate: "2026-01-02" })
            )
        ).toMatchObject({
            about: "details",
            message: expect.stringMatching(/before/i),
        });
    });

    it("says a review that runs on is about the review", () => {
        const reviewDoc = fromPlainText("a".repeat(REVIEW_MAX_CHARS + 1));
        expect(validateDraft(draft({ reviewDoc }))).toMatchObject({
            about: "review",
        });
    });

    it("passes a coherent draft, and one with the fields left blank", () => {
        expect(
            validateDraft(
                draft({
                    achievementsCompleted: "46",
                    achievementsTotal: "52",
                    startDate: "2026-01-02",
                    finishDate: "2026-02-11",
                })
            )
        ).toBeNull();
        expect(validateDraft(draft())).toBeNull();
    });

    it("asks for a status when none was chosen", () => {
        expect(validateDraft(emptyDraft)).toMatchObject({ about: "status" });
    });
});

describe("achievementFraction", () => {
    it("is the completed share of the total", () => {
        expect(
            achievementFraction(
                draft({ achievementsCompleted: "46", achievementsTotal: "52" })
            )
        ).toBeCloseTo(0.8846, 3);
    });

    it("is null without both halves, and never divides by zero", () => {
        expect(
            achievementFraction(draft({ achievementsTotal: "52" }))
        ).toBeNull();
        expect(
            achievementFraction(
                draft({ achievementsCompleted: "5", achievementsTotal: "0" })
            )
        ).toBeNull();
    });
});

describe("hours", () => {
    it("saves hours however they were written", () => {
        const input = toGameLogInput(
            draft({ hoursPlayed: "12h30", hoursToBeat: "40,5" })
        );
        expect(input.hoursPlayed).toBe(12.5);
        expect(input.hoursToBeat).toBe(40.5);
    });

    /* "12h30" used to be dropped without a word and saved as no hours. */
    it("refuses to save hours it can't read, rather than dropping them", () => {
        expect(validateDraft(draft({ hoursPlayed: "a while" }))).toEqual({
            about: "details",
            message: HOURS_HINT,
        });
        expect(validateDraft(draft({ hoursPlayed: "12h30" }))).toBeNull();
    });
});

describe("fieldsFor", () => {
    it("asks a played log for everything", () => {
        expect([...fieldsFor("played")]).toEqual([
            "rating",
            "review",
            "hoursPlayed",
            "hoursToBeat",
            "startDate",
            "finishDate",
            "achievements",
        ]);
    });

    it("leaves the finish date off a game still being played", () => {
        const playing = fieldsFor("playing");
        expect(playing.has("finishDate")).toBe(false);
        expect(playing.has("rating")).toBe(true);
    });

    it("asks a wishlist entry for nothing it can't have", () => {
        expect(fieldsFor("wishlist").size).toBe(0);
    });

    it("asks a backlog entry how hyped you are, and nothing else", () => {
        expect([...fieldsFor("backlog")]).toEqual(["hype"]);
        expect(fieldsFor("played").has("hype")).toBe(false);
    });
});

describe("an advanced rating", () => {
    const all = { gameplay: 9, story: 8, art: 7, soundtrack: 6, characters: 8 };

    it("sets the rating it was saved with, its average say", () => {
        const state = logReducer(draft({ rating: 4 }), {
            type: "breakdown",
            value: all,
            rating: 7.5,
        });
        expect(state).toMatchObject({ rating: 7.5, breakdown: all });
    });

    it("leaves the rating there already when told to keep it", () => {
        const state = logReducer(draft({ rating: 9 }), {
            type: "breakdown",
            value: all,
        });
        expect(state).toMatchObject({ rating: 9, breakdown: all });
    });

    it("stays when the rating is changed on its own", () => {
        const state = logReducer(draft({ rating: 8, breakdown: all }), {
            type: "rating",
            value: 6,
        });
        expect(state).toMatchObject({ rating: 6, breakdown: all });
    });

    it("goes when removed, leaving the rating", () => {
        const state = logReducer(draft({ rating: 7.5, breakdown: all }), {
            type: "breakdown",
            value: null,
        });
        expect(state).toMatchObject({ rating: 7.5, breakdown: null });
    });

    it("comes back with a log rated that way, and goes to the API", () => {
        const state = logReducer(draft(), {
            type: "hydrate",
            log: {
                id: 1,
                gameId: 1,
                status: "played",
                playedStatus: null,
                rating: 8.5,
                ratingBreakdown: all,
                hoursPlayed: null,
                hoursToBeat: null,
                startDate: null,
                finishDate: null,
                platform: null,
                system: null,
                achievementsTotal: null,
                achievementsCompleted: null,
                createdAt: "",
                updatedAt: "",
            },
        });
        expect(state.breakdown).toEqual(all);
        expect(toGameLogInput(state).ratingBreakdown).toEqual(all);
        expect(toGameLogInput(draft()).ratingBreakdown).toBeNull();
    });
});

describe("the review in a draft", () => {
    const spoiled: RichTextDoc = {
        type: "doc",
        content: [
            {
                type: "paragraph",
                content: [
                    { type: "text", text: "Worth it for " },
                    {
                        type: "text",
                        text: "the final boss",
                        marks: [{ type: "spoiler" }],
                    },
                ],
            },
        ],
    };

    it("opens a formatted review as it was written", () => {
        const next = logReducer(emptyDraft, {
            type: "hydrate",
            log: null,
            review: {
                body: "Worth it for [spoiler]",
                richBody: spoiled,
                isPublic: true,
                containsSpoilers: false,
            },
        });
        expect(next.reviewDoc).toEqual(spoiled);
    });

    it("counts an emptied editor as no review", () => {
        const written = logReducer(emptyDraft, {
            type: "review",
            value: spoiled,
        });
        expect(written.reviewDoc).toEqual(spoiled);
        const cleared = logReducer(written, {
            type: "review",
            value: { type: "doc", content: [{ type: "paragraph" }] },
        });
        expect(cleared).toEqual(emptyDraft);
    });

    it("measures the words, not the formatting", () => {
        expect(reviewLength(emptyDraft)).toBe(0);
        expect(reviewLength(draft({ reviewDoc: spoiled }))).toBe(27);
    });

    it("sends the document with a plain body that hides its spoilers", () => {
        expect(
            toReviewInput(draft({ reviewDoc: spoiled, reviewIsPublic: false }))
        ).toEqual({
            body: "Worth it for [spoiler]",
            richBody: spoiled,
            isPublic: false,
            containsSpoilers: false,
        });
        expect(toReviewInput(emptyDraft)).toBeNull();
    });
});
