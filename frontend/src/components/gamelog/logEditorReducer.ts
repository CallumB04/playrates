import {
    cleanBreakdown,
    fromPlainText,
    isEmptyDoc,
    REVIEW_MAX_CHARS,
    reviewBodyOf,
    toPlainText,
    type ReviewInput,
    type RichTextDoc,
    type GameLog,
    type GameLogInput,
    type GameStatus,
    type PlayedStatus,
    type RatingBreakdown,
} from "@playrates/shared";
import { parseHours } from "../../lib/parseHours";

export interface LogDraft {
    status: GameStatus;
    playedStatus: PlayedStatus | null;
    rating: number | null;
    hoursPlayed: string;
    hoursToBeat: string;
    startDate: string;
    finishDate: string;
    /** The family, derived from `system` — never picked directly. */
    platform: string;
    system: string;
    achievementsCompleted: string;
    achievementsTotal: string;
    /** Null with nothing written. */
    reviewDoc: RichTextDoc | null;
    reviewIsPublic: boolean;
    reviewSpoilers: boolean;
    /** 1 to 5 flames, for a backlog log. */
    hype: number | null;
    /** The advanced rating's five scores; null without one. */
    breakdown: RatingBreakdown | null;
}

export const emptyDraft: LogDraft = {
    status: "played",
    playedStatus: null,
    rating: null,
    hoursPlayed: "",
    hoursToBeat: "",
    startDate: "",
    finishDate: "",
    platform: "",
    system: "",
    achievementsCompleted: "",
    achievementsTotal: "",
    reviewDoc: null,
    reviewIsPublic: true,
    reviewSpoilers: false,
    hype: null,
    breakdown: null,
};

export type LogAction =
    | {
          type: "set";
          field: Exclude<keyof LogDraft, "reviewDoc">;
          value: string | boolean | null;
      }
    | { type: "review"; value: RichTextDoc }
    | { type: "status"; value: GameStatus }
    | { type: "system"; value: string; platform: string }
    | { type: "playedStatus"; value: PlayedStatus | null }
    | { type: "rating"; value: number | null }
    /** Rating by category, on ({}) or off (null). */
    /** Scores by category, saved from their own popup, with the rating
     *  to go beside them: their average, or the one there already. */
    | {
          type: "breakdown";
          value: RatingBreakdown | null;
          rating?: number | null;
      }
    | { type: "hype"; value: number | null }
    | {
          type: "hydrate";
          log: GameLog | null;
          review?: {
              body: string;
              richBody?: RichTextDoc | null;
              isPublic: boolean;
              containsSpoilers: boolean;
          } | null;
      };

/** A review written before formatting opens as the plain text it was. */
const reviewDocOf = (
    review: { body: string; richBody?: RichTextDoc | null } | null | undefined
): RichTextDoc | null =>
    review ? (review.richBody ?? fromPlainText(review.body)) : null;

/** How long the review reads, against its limit. */
export const reviewLength = (draft: LogDraft): number =>
    draft.reviewDoc ? toPlainText(draft.reviewDoc).length : 0;

/** The review as the API wants it, or null for none. The plain body goes
 *  too, for the formatting-blind; the server writes its own from the
 *  document either way. */
export const toReviewInput = (draft: LogDraft): ReviewInput | null =>
    draft.reviewDoc
        ? {
              body: reviewBodyOf(draft.reviewDoc),
              richBody: draft.reviewDoc,
              isPublic: draft.reviewIsPublic,
              containsSpoilers: draft.reviewSpoilers,
          }
        : null;

const numberOrEmpty = (value: number | null): string =>
    value === null ? "" : String(value);

export const logReducer = (state: LogDraft, action: LogAction): LogDraft => {
    switch (action.type) {
        case "status":
            return {
                ...state,
                status: action.value,
                // A substatus only means anything on a played log.
                playedStatus:
                    action.value === "played" ? state.playedStatus : null,
            };

        case "playedStatus":
            return { ...state, playedStatus: action.value };

        // Both at once: the family is a function of the machine, so letting
        // them drift would put a log on a PS5 under "Xbox".
        case "system":
            return {
                ...state,
                system: action.value,
                platform: action.platform,
            };

        case "rating":
            return { ...state, rating: action.value };

        case "breakdown":
            return {
                ...state,
                breakdown: action.value,
                rating:
                    action.rating === undefined ? state.rating : action.rating,
            };

        case "hype":
            return { ...state, hype: action.value };

        case "set":
            return { ...state, [action.field]: action.value } as LogDraft;

        // An emptied editor is no review, as an untouched one is, so
        // writing and then clearing it leaves nothing to discard.
        case "review":
            return {
                ...state,
                reviewDoc: isEmptyDoc(action.value) ? null : action.value,
            };

        case "hydrate": {
            const { log, review } = action;
            if (!log) {
                return {
                    ...emptyDraft,
                    reviewDoc: reviewDocOf(review),
                    reviewIsPublic: review?.isPublic ?? true,
                    reviewSpoilers: review?.containsSpoilers ?? false,
                };
            }
            return {
                status: log.status,
                playedStatus: log.playedStatus,
                rating: log.rating,
                hoursPlayed: numberOrEmpty(log.hoursPlayed),
                hoursToBeat: numberOrEmpty(log.hoursToBeat),
                startDate: log.startDate ?? "",
                finishDate: log.finishDate ?? "",
                platform: log.platform ?? "",
                system: log.system ?? "",
                achievementsCompleted: numberOrEmpty(log.achievementsCompleted),
                achievementsTotal: numberOrEmpty(log.achievementsTotal),
                reviewDoc: reviewDocOf(review),
                reviewIsPublic: review?.isPublic ?? true,
                reviewSpoilers: review?.containsSpoilers ?? false,
                hype: log.hype ?? null,
                breakdown: log.ratingBreakdown ?? null,
            };
        }
    }
};

const toNumber = (value: string): number | null => {
    const trimmed = value.trim();
    if (trimmed === "") return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
};

const hoursOrNull = (value: string): number | null => {
    const hours = parseHours(value);
    return hours === null || Number.isNaN(hours) ? null : hours;
};

/** True when there's something in an hours field it can't read. */
export const unreadableHours = (value: string): boolean =>
    Number.isNaN(parseHours(value));

const toDate = (value: string): string | null =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

export const HOURS_HINT = "Hours can be written as 12, 12.5 or 12h30.";

/** The draft as the API wants it. Empty strings become nulls, not zeroes. */
export const toGameLogInput = (draft: LogDraft): GameLogInput => ({
    status: draft.status,
    playedStatus: draft.status === "played" ? draft.playedStatus : null,
    rating: draft.rating,
    hoursPlayed: hoursOrNull(draft.hoursPlayed),
    hoursToBeat: hoursOrNull(draft.hoursToBeat),
    startDate: toDate(draft.startDate),
    finishDate: toDate(draft.finishDate),
    platform: draft.platform || null,
    system: draft.system || null,
    achievementsCompleted: toNumber(draft.achievementsCompleted),
    achievementsTotal: toNumber(draft.achievementsTotal),
    hype: draft.status === "backlog" ? draft.hype : null,
    ratingBreakdown: cleanBreakdown(draft.breakdown),
});

/** Mirrors the database CHECKs, so the form can point at the bad field
 *  instead of surfacing a 422. */
export const validateDraft = (draft: LogDraft): string | null => {
    if (
        unreadableHours(draft.hoursPlayed) ||
        unreadableHours(draft.hoursToBeat)
    ) {
        return HOURS_HINT;
    }
    const completed = toNumber(draft.achievementsCompleted);
    const total = toNumber(draft.achievementsTotal);
    if (completed !== null && total !== null && completed > total) {
        return "Completed achievements can’t exceed the total.";
    }

    if (reviewLength(draft) > REVIEW_MAX_CHARS) {
        return `A review can be ${REVIEW_MAX_CHARS.toLocaleString("en-GB")} characters at most.`;
    }

    const start = toDate(draft.startDate);
    const finish = toDate(draft.finishDate);
    if (start && finish && finish < start) {
        return "A game can’t be finished before it was started.";
    }

    return null;
};

export const achievementFraction = (draft: LogDraft): number | null => {
    const completed = toNumber(draft.achievementsCompleted);
    const total = toNumber(draft.achievementsTotal);
    if (completed === null || !total) return null;
    return Math.min(1, Math.max(0, completed / total));
};

export type LogField =
    | "rating"
    | "review"
    | "hoursPlayed"
    | "hoursToBeat"
    | "startDate"
    | "finishDate"
    | "achievements"
    | "hype";

const EVERY: LogField[] = [
    "rating",
    "review",
    "hoursPlayed",
    "hoursToBeat",
    "startDate",
    "finishDate",
    "achievements",
];

/**
 * What a log at this status asks for, beyond the platform every log can have.
 * A wishlist entry has nothing to rate, review or time.
 * A field it doesn't ask for keeps its value, so changing status by mistake
 * and back loses nothing.
 */
export const fieldsFor = (status: GameStatus): ReadonlySet<LogField> => {
    switch (status) {
        case "played":
            return new Set(EVERY);
        case "playing":
            return new Set(EVERY.filter((field) => field !== "finishDate"));
        case "backlog":
            return new Set(["hype"]);
        default:
            return new Set();
    }
};

/** Whether a log at this status has details to tuck away. On a shelf only the
 *  platform is left, so it's asked for outright. */
export const hasDetails = (status: GameStatus): boolean =>
    status === "played" || status === "playing";

/** How many of the tucked-away details hold something, so they open on
 *  their own for a log that has them. */
export const filledDetails = (draft: LogDraft): number =>
    [
        draft.hoursPlayed,
        draft.hoursToBeat,
        draft.startDate,
        draft.finishDate,
        draft.system,
        draft.achievementsCompleted || draft.achievementsTotal,
    ].filter((value) => value.trim() !== "").length;
