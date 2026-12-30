import { FAVOURITE_OFFER_RATING, type LogWithReview } from "@playrates/shared";
import {
    emptyDraft,
    logReducer,
    validateDraft,
    type LogDraft,
} from "./logEditorReducer";

/** One console's log in the editor: saved already, or about to be. */
export interface LogTab {
    key: string;
    /** Null until a new log is saved. */
    logId: number | null;
    /** As it was opened, to tell what has changed. Null on a new log. */
    original: LogDraft | null;
    /** What a new log started from, to tell whether anything's been put in. */
    start?: LogDraft;
    draft: LogDraft;
    hadReview: boolean;
}

export const NEW_TAB = "new";

export const tabForLog = (log: LogWithReview): LogTab => {
    const draft = logReducer(emptyDraft, {
        type: "hydrate",
        log,
        review: log.review
            ? {
                  body: log.review.body,
                  richBody: log.review.richBody,
                  isPublic: log.review.isPublic,
                  containsSpoilers: log.review.containsSpoilers,
              }
            : null,
    });
    return {
        key: `log-${log.id}`,
        logId: log.id,
        original: draft,
        draft,
        hadReview: !!log.review,
    };
};

export const newTab = (system?: {
    system: string;
    platform: string;
}): LogTab => {
    const draft = system ? { ...emptyDraft, ...system } : emptyDraft;
    return {
        key: NEW_TAB,
        logId: null,
        original: null,
        start: draft,
        draft,
        hadReview: false,
    };
};

/** A tab once its log has saved. With its review still to send, only the
 *  review counts as changed, so saving again updates this log rather than
 *  adding the game a second time. */
export const savedTab = (
    tab: LogTab,
    logId: number,
    reviewSaved: boolean
): LogTab => {
    const review = reviewSaved ? tab.draft : (tab.original ?? emptyDraft);
    return {
        ...tab,
        key: `log-${logId}`,
        logId,
        original: {
            ...tab.draft,
            reviewDoc: review.reviewDoc,
            reviewIsPublic: review.reviewIsPublic,
            reviewSpoilers: review.reviewSpoilers,
        },
        hadReview: reviewSaved ? tab.draft.reviewDoc !== null : tab.hadReview,
    };
};

/** Whether Save has anything to write for this tab. */
export const isDirty = (tab: LogTab): boolean =>
    tab.original === null ||
    JSON.stringify(tab.draft) !== JSON.stringify(tab.original);

/** Whether closing would lose something typed or picked: unlike `isDirty`,
 *  a new log nobody has touched yet has nothing to lose. */
export const hasChanges = (tab: LogTab): boolean =>
    JSON.stringify(tab.draft) !==
    JSON.stringify(tab.original ?? tab.start ?? emptyDraft);

/** Consoles the other tabs hold, which this one can't take. */
export const takenBy = (tabs: LogTab[], exceptKey: string): string[] =>
    tabs
        .filter((t) => t.key !== exceptKey && t.draft.system)
        .map((t) => t.draft.system);

/* With more than one log, the console is what tells them apart, so each
   needs one. A log that never named one may stay that way: it is the one
   log a game can have without. */
export const needsConsole = (tab: LogTab, tabs: LogTab[]): boolean =>
    tabs.length > 1 &&
    !tab.draft.system &&
    !(tab.logId !== null && !tab.original?.system);

/** Whether this tab would need a console if it had none, so it can't be
 *  taken back to "Not set". */
export const mustNameConsole = (tab: LogTab, tabs: LogTab[]): boolean =>
    needsConsole({ ...tab, draft: { ...tab.draft, system: "" } }, tabs);

export interface LogProblem {
    /** The part of the form it can be put right in. */
    about: "console" | "status" | "review" | "details";
    message: string;
}

/** What stops these tabs saving, if anything: the first one, and where it
 *  can be put right. */
export const firstProblem = (
    pending: LogTab[],
    tabs: LogTab[]
): (LogProblem & { key: string }) | null => {
    for (const t of pending) {
        if (needsConsole(t, tabs)) {
            return {
                key: t.key,
                about: "console",
                message: "Pick the platform this log is for.",
            };
        }
        const problem = validateDraft(t.draft);
        if (problem) return { key: t.key, ...problem };
    }
    return null;
};

/** The tab to open on: the log asked for, a new one, or the first. */
export const startingTab = (
    tabs: LogTab[],
    logId: number | null | undefined,
    headlineId: number | undefined
): string => {
    if (logId === null) return NEW_TAB;
    const wanted = logId ?? headlineId;
    return tabs.find((t) => t.logId === wanted)?.key ?? tabs[0]?.key ?? NEW_TAB;
};

const DONE = new Set(["finished", "mastered"]);
const isDone = (draft: LogDraft | null) =>
    draft?.status === "played" && DONE.has(draft.playedStatus ?? "");

const hasEnding = (draft: LogDraft | null) =>
    draft?.status === "played" && !!draft.playedStatus;

/** The tab a save just finished or mastered the game on, if any: worth
 *  offering to share. Shelving it, or saving one already finished, isn't. */
export const justFinished = (tabs: LogTab[]): LogTab | undefined =>
    tabs.find((t) => isDone(t.draft) && !isDone(t.original));

/** Whether a save just said how the game ended, however it did: finished,
 *  mastered, shelved or retired. */
export const justDone = (tabs: LogTab[]): boolean =>
    tabs.some((t) => hasEnding(t.draft) && !hasEnding(t.original));

/** Whether a save just rated the game high enough to be a favourite. */
export const justLoved = (tabs: LogTab[]): boolean =>
    tabs.some(
        (t) =>
            (t.draft.rating ?? 0) >= FAVOURITE_OFFER_RATING &&
            (t.original?.rating ?? 0) < FAVOURITE_OFFER_RATING
    );

/**
 * Choosing a console from "+": it names a saved log that has none, the one
 * log a game may have without, rather than opening a second beside it.
 * Otherwise it opens a new log on it, or moves the one already open.
 */
export const addPlatform = (
    tabs: LogTab[],
    on: { system: string; platform: string }
): { tabs: LogTab[]; active: string } => {
    const set = (t: LogTab) => ({ ...t, draft: { ...t.draft, ...on } });
    const bare = tabs.find((t) => t.key !== NEW_TAB && !t.draft.system);
    if (bare) {
        return {
            tabs: tabs.map((t) => (t === bare ? set(t) : t)),
            active: bare.key,
        };
    }
    return {
        tabs: tabs.some((t) => t.key === NEW_TAB)
            ? tabs.map((t) => (t.key === NEW_TAB ? set(t) : t))
            : [...tabs, newTab(on)],
        active: NEW_TAB,
    };
};
