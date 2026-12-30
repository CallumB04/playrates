import { describe, expect, it } from "vitest";
import { emptyDraft, type LogDraft } from "./logEditorReducer";
import { newTab, type LogTab } from "./logTabs";
import { momentIn, savedMessage, type SavedLogs } from "./saveOutcome";

const tab = (draft: Partial<LogDraft> = {}, logId: number | null = null) => ({
    ...newTab(),
    logId,
    original: logId === null ? null : emptyDraft,
    draft: { ...emptyDraft, ...draft },
});
const saved = (
    pending: LogTab[],
    overrides: Partial<SavedLogs> = {}
): SavedLogs => ({
    pending,
    savedCount: 0,
    created: true,
    count: 7,
    ...overrides,
});
const onPs5 = () => "PlayStation 5";
const game = { id: 1, title: "Hades II" };
const finished: Partial<LogDraft> = {
    status: "played",
    playedStatus: "finished",
    rating: 9,
};

describe("savedMessage", () => {
    it("leaves a round number of games to the badges", () => {
        const message = savedMessage(saved([tab()], { count: 100 }), onPs5);
        expect(message).toBe("Entry saved");
    });

    it("doesn't count another console of a game already logged", () => {
        const second = saved([tab()], { savedCount: 1, count: 100 });
        expect(savedMessage(second, onPs5)).toBe(
            "Added PlayStation 5 to your logs"
        );
        expect(savedMessage(second, () => null)).toBe(
            "Added another platform to your logs"
        );
    });

    it("stays plain for an ordinary save", () => {
        const edited = { savedCount: 2, created: false };
        expect(savedMessage(saved([tab()]), onPs5)).toBe("Entry saved");
        expect(savedMessage(saved([tab({}, 4)], edited), onPs5)).toBe(
            "Entry updated"
        );
        expect(
            savedMessage(saved([tab({}, 4), tab({}, 5)], edited), onPs5)
        ).toBe("Logs updated");
    });
});

describe("momentIn", () => {
    it("offers to share a finished game, with its rating", () => {
        const moment = momentIn(saved([tab(finished)]), "kai", game);
        expect(moment?.text).toContain("finished Hades II");
        expect(moment?.text).toContain("9/10");
    });

    it("offers the finish, not the round number it made", () => {
        const moment = momentIn(
            saved([tab(finished)], { count: 100 }),
            "kai",
            game
        );
        expect(moment?.text).toContain("I just finished");
        expect(moment?.text).not.toContain("100");
    });

    it("offers nothing for an ordinary save", () => {
        expect(momentIn(saved([tab()]), "kai", game)).toBeNull();
    });
});
