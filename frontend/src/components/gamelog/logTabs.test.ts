import { fromPlainText } from "@playrates/shared";
import { describe, expect, it } from "vitest";
import type { LogWithReview } from "@playrates/shared";
import { buildGameLog } from "../../test/msw/handlers";
import {
    addPlatform,
    hasChanges,
    isDirty,
    justDone,
    justFinished,
    NEW_TAB,
    needsConsole,
    newTab,
    savedTab,
    startingTab,
    tabForLog,
    takenBy,
    type LogTab,
} from "./logTabs";
import { emptyDraft, type LogDraft } from "./logEditorReducer";

const log = (overrides: Partial<LogWithReview> = {}): LogWithReview => {
    const { game: _game, ...plain } = buildGameLog();
    void _game;
    return { ...plain, review: null, ...overrides };
};

describe("hasChanges", () => {
    it("has nothing to lose on a new log nobody has touched", () => {
        expect(hasChanges(newTab())).toBe(false);
        expect(
            hasChanges(newTab({ system: "ps5", platform: "playstation" }))
        ).toBe(false);
    });

    it("has something to lose once anything is put in, new or saved", () => {
        const fresh = newTab();
        expect(
            hasChanges({ ...fresh, draft: { ...fresh.draft, rating: 8 } })
        ).toBe(true);
        const saved = tabForLog(log({ id: 4 }));
        expect(hasChanges(saved)).toBe(false);
        expect(
            hasChanges({
                ...saved,
                draft: {
                    ...saved.draft,
                    reviewDoc: fromPlainText("Loved it"),
                },
            })
        ).toBe(true);
    });
});

describe("log tabs", () => {
    it("opens a saved log with nothing to save", () => {
        const tab = tabForLog(log({ id: 4 }));
        expect(tab.key).toBe("log-4");
        expect(isDirty(tab)).toBe(false);
    });

    it("has something to save once the draft moves from the log", () => {
        const tab = tabForLog(log());
        expect(isDirty({ ...tab, draft: { ...tab.draft, rating: 3 } })).toBe(
            true
        );
    });

    it("always saves a new tab", () => {
        expect(isDirty(newTab())).toBe(true);
    });

    it("keeps the review that came with the log", () => {
        const tab = tabForLog(
            log({
                review: {
                    id: 1,
                    gameId: 1,
                    logId: 10,
                    body: "Good.",
                    isPublic: false,
                    containsSpoilers: true,
                    createdAt: "",
                    updatedAt: "",
                },
            })
        );
        expect(tab.hadReview).toBe(true);
        expect(tab.draft).toMatchObject({
            reviewDoc: fromPlainText("Good."),
            reviewIsPublic: false,
            reviewSpoilers: true,
        });
    });

    it("lists the consoles the other tabs hold", () => {
        const tabs = [
            tabForLog(log({ id: 1, system: "steam" })),
            tabForLog(log({ id: 2, system: "nintendo-switch" })),
            newTab(),
        ];
        expect(takenBy(tabs, NEW_TAB)).toEqual(["steam", "nintendo-switch"]);
        expect(takenBy(tabs, "log-1")).toEqual(["nintendo-switch"]);
    });

    /* The console is what tells several logs apart. */
    it("needs a console on a new log beside another", () => {
        const tabs = [tabForLog(log({ id: 1 })), newTab()];
        expect(needsConsole(tabs[1]!, tabs)).toBe(true);
        expect(needsConsole(newTab(), [newTab()])).toBe(false);
    });

    /* The one log a game may have without one. */
    it("lets a log that never named a console stay that way", () => {
        const bare = tabForLog(log({ id: 1, system: null, platform: null }));
        const tabs = [bare, tabForLog(log({ id: 2, system: "steam" }))];
        expect(needsConsole(bare, tabs)).toBe(false);
    });

    it("opens on the log asked for, a new one, or the headline", () => {
        const tabs = [tabForLog(log({ id: 1 })), tabForLog(log({ id: 2 }))];
        expect(startingTab(tabs, 2, 1)).toBe("log-2");
        expect(startingTab(tabs, null, 1)).toBe(NEW_TAB);
        expect(startingTab(tabs, undefined, 1)).toBe("log-1");
    });
});

describe("justFinished", () => {
    const tab = (
        draft: Partial<LogDraft>,
        original: Partial<LogDraft> | null
    ): LogTab => ({
        key: "t",
        logId: 1,
        draft: { ...emptyDraft, status: "played", ...draft },
        original: original && {
            ...emptyDraft,
            status: "played",
            ...original,
        },
        hadReview: false,
    });

    it("finds a game newly finished or mastered", () => {
        expect(
            justFinished([
                tab({ playedStatus: "finished" }, { status: "playing" }),
            ])
        ).toBeDefined();
        expect(
            justFinished([tab({ playedStatus: "mastered" }, null)])
        ).toBeDefined();
        expect(
            justFinished([
                tab({ playedStatus: "mastered" }, { playedStatus: "finished" }),
            ])
        ).toBeUndefined();
    });

    it("leaves out shelving, retiring and plain played", () => {
        for (const playedStatus of ["shelved", "retired", null] as const) {
            expect(
                justFinished([tab({ playedStatus }, { status: "playing" })])
            ).toBeUndefined();
        }
    });

    it("counts every ending as done with it, but not plain played", () => {
        for (const playedStatus of [
            "finished",
            "mastered",
            "shelved",
            "retired",
        ] as const) {
            expect(
                justDone([tab({ playedStatus }, { status: "playing" })])
            ).toBe(true);
            expect(justDone([tab({ playedStatus }, { playedStatus })])).toBe(
                false
            );
        }
        expect(justDone([tab({}, { status: "playing" })])).toBe(false);
    });
});

describe("addPlatform", () => {
    const ps5 = { system: "ps5", platform: "playstation" };

    it("names the console on a log that has none, rather than adding one", () => {
        const bare = tabForLog(log({ id: 4, system: null, platform: null }));
        const { tabs, active } = addPlatform([bare], ps5);
        expect(tabs).toHaveLength(1);
        expect(active).toBe("log-4");
        expect(tabs[0]!.draft).toMatchObject(ps5);
        expect(isDirty(tabs[0]!)).toBe(true);
    });

    it("opens a new log beside one that has its console", () => {
        const named = tabForLog(log({ id: 4, system: "switch" }));
        const { tabs, active } = addPlatform([named], ps5);
        expect(tabs.map((t) => t.key)).toEqual(["log-4", NEW_TAB]);
        expect(active).toBe(NEW_TAB);
        expect(tabs[1]!.draft).toMatchObject(ps5);
    });

    it("moves the new log that's already open instead of adding another", () => {
        const named = tabForLog(log({ id: 4, system: "switch" }));
        const first = addPlatform([named], ps5).tabs;
        const { tabs } = addPlatform(first, {
            system: "xsx",
            platform: "xbox",
        });
        expect(tabs).toHaveLength(2);
        expect(tabs[1]!.draft.system).toBe("xsx");
    });
});

describe("savedTab", () => {
    const written = {
        ...newTab(),
        draft: {
            ...emptyDraft,
            rating: 8,
            reviewDoc: fromPlainText("Loved it"),
        },
    };

    it("has nothing left to save once both went", () => {
        const tab = savedTab(written, 9, true);
        expect(tab).toMatchObject({ key: "log-9", logId: 9, hadReview: true });
        expect(isDirty(tab)).toBe(false);
    });

    it("still has the review to send when only the log went", () => {
        const tab = savedTab(written, 9, false);
        expect(tab).toMatchObject({ logId: 9, hadReview: false });
        expect(tab.original).toMatchObject({ rating: 8, reviewDoc: null });
        expect(isDirty(tab)).toBe(true);
        expect(hasChanges(tab)).toBe(true);
    });
});
