import { describe, expect, it } from "vitest";
import { fromPlainText } from "@playrates/shared";
import { emptyDraft, type LogDraft } from "./logEditorReducer";
import { detailsLine, reviewLine } from "./logSummary";

const draft = (over: Partial<LogDraft> = {}): LogDraft => ({
    ...emptyDraft,
    ...over,
});

describe("reviewLine", () => {
    it("is the review's first line, and nothing with none written", () => {
        const reviewDoc = fromPlainText("  Best bosses yet\n\nThe rest");
        expect(reviewLine(draft({ reviewDoc }))).toBe("Best bosses yet");
        expect(reviewLine(draft())).toBeNull();
    });
});

describe("detailsLine", () => {
    it("runs together what's been filled in", () => {
        expect(
            detailsLine(
                draft({
                    hoursPlayed: "41",
                    achievementsCompleted: "32",
                    achievementsTotal: "50",
                    finishDate: "2026-02-03",
                }),
                "PS5"
            )
        ).toBe("PS5 · 41h · 64%");
        expect(
            detailsLine(
                draft({ hoursPlayed: "41", finishDate: "2026-02-03" }),
                "PS5"
            )
        ).toBe("PS5 · 41h · finished 3 Feb 2026");
    });

    it("says when a game being played was started, not a finish it can't have", () => {
        expect(
            detailsLine(
                draft({
                    status: "playing",
                    startDate: "2026-01-02",
                    finishDate: "2026-02-03",
                }),
                null
            )
        ).toBe("started 2 Jan 2026");
    });

    it("falls back to the hours to beat, then to nothing", () => {
        expect(detailsLine(draft({ hoursToBeat: "12h30" }), null)).toBe(
            "12.5h to beat"
        );
        expect(detailsLine(draft({ hoursPlayed: "ages" }), null)).toBeNull();
    });
});
