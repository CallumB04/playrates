import {
    GIVEAWAY_WHEEL_DAYS,
    type GiveawayDetail,
    type GiveawayPerson,
} from "@playrates/shared";
import { formatCount, plural } from "./format";

const DAY_MS = 86_400_000;

/** "Ends in 12 days", and by the clock on its last. */
export const timeLeft = (endsAt: string, now: number): string => {
    const left = Date.parse(endsAt) - now;
    if (left <= 0) return "Finished";
    const days = Math.floor(left / DAY_MS);
    if (days >= 1) return `Ends in ${days} ${plural(days, "day")}`;
    const hours = Math.floor(left / 3_600_000);
    return hours >= 1
        ? `Ends in ${hours} ${plural(hours, "hour")}`
        : "Ends within the hour";
};

export const ticketsOf = (n: number): string =>
    `${formatCount(n)} ${plural(n, "ticket")}`;

const seenKey = (drawnAt: string) => `pr_wheel:${drawnAt}`;

/** Whether the page opens on the wheel: for a few days after the draw, the
 *  first time this device sees it. */
export const wheelDue = (drawnAt: string, now: number): boolean => {
    if (now - Date.parse(drawnAt) > GIVEAWAY_WHEEL_DAYS * DAY_MS) return false;
    try {
        return localStorage.getItem(seenKey(drawnAt)) === null;
    } catch {
        // Private browsing can't remember, and every time is too often.
        return false;
    }
};

export const noteWheel = (drawnAt: string): void => {
    try {
        localStorage.setItem(seenKey(drawnAt), "1");
    } catch {
        // As above.
    }
};

export const WHEEL_SEGMENTS = 20;
/** Where the winner sits, so it comes round to the top at the end. */
export const WHEEL_WINNER = 0;

/** Who's round the wheel: the winner once, and everyone else shared out
 *  over the rest of it. */
export const wheelPeople = (
    giveaway: Pick<GiveawayDetail, "faces">,
    winner: GiveawayPerson
): GiveawayPerson[] => {
    const others = giveaway.faces.filter((f) => f.username !== winner.username);
    const blank: GiveawayPerson = {
        username: null,
        avatarUrl: null,
        accent: winner.accent,
        open: false,
    };
    return Array.from({ length: WHEEL_SEGMENTS }, (_, i) =>
        i === WHEEL_WINNER
            ? winner
            : (others[(i - 1) % Math.max(1, others.length)] ?? blank)
    );
};
