import {
    eventPath,
    GIVEAWAY_WHEEL_DAYS,
    type GiveawayDetail,
    type GiveawayPerson,
} from "@playrates/shared";
import { formatCount, plural } from "./format";

const DAY_MS = 86_400_000;

/** "Ends in 12 days", then "Ends in 5 hr 12 min" on its last. */
export const timeLeft = (endsAt: string, now: number): string => {
    const left = Date.parse(endsAt) - now;
    if (left <= 0) return "Finished";
    const days = Math.floor(left / DAY_MS);
    if (days >= 1) return `Ends in ${days} ${plural(days, "day")}`;
    const minutes = Math.floor(left / 60_000);
    if (minutes < 1) return "Ends in under a minute";
    const hours = Math.floor(minutes / 60);
    return `Ends in ${hours > 0 ? `${hours} hr ` : ""}${minutes % 60} min`;
};

export const ticketsOf = (n: number): string =>
    `${formatCount(n)} ${plural(n, "ticket")}`;

/** The giveaway, with your invite already open over it. */
export const giveawayInvitePath = (slug: string): string =>
    `${eventPath(slug)}?invite=1`;

const invitedKey = (slug: string, userId: string) =>
    `pr_giveaway_invite:${slug}:${userId}`;

/** Whether the page opens on the invite: the first time this member sees
 *  this giveaway here. By member, as two can share a browser. */
export const inviteDue = (slug: string, userId: string): boolean => {
    try {
        return localStorage.getItem(invitedKey(slug, userId)) === null;
    } catch {
        // Private browsing can't remember, and every time is too often.
        return false;
    }
};

export const noteInvite = (slug: string, userId: string): void => {
    try {
        localStorage.setItem(invitedKey(slug, userId), "1");
    } catch {
        // As above.
    }
};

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
