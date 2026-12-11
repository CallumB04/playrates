/* What this device has already celebrated, kept until the server agrees:
   a refused "seen" replayed the level-up popup on every page. */

export interface SeenHere {
    /** The newest XP event said. */
    xp: number;
    /** Badges said, as "badge:metal". */
    badges: string[];
    /** The highest level celebrated. */
    level: number;
}

const NONE: SeenHere = { xp: 0, badges: [], level: 0 };

/** Enough to cover any run of failed saves, without growing for ever. */
const KEPT_BADGES = 100;

const key = (userId: string) => `pr_seen:${userId}`;

export const badgeKey = (b: { badge: string; metal: number }) =>
    `${b.badge}:${b.metal}`;

export const readSeen = (userId: string): SeenHere => {
    try {
        const raw = localStorage.getItem(key(userId));
        if (!raw) return NONE;
        const parsed = JSON.parse(raw) as Partial<SeenHere>;
        return {
            xp: typeof parsed.xp === "number" ? parsed.xp : 0,
            badges: Array.isArray(parsed.badges) ? parsed.badges : [],
            level: typeof parsed.level === "number" ? parsed.level : 0,
        };
    } catch {
        return NONE;
    }
};

export const noteSeen = (userId: string, add: Partial<SeenHere>): void => {
    const was = readSeen(userId);
    const next: SeenHere = {
        xp: Math.max(was.xp, add.xp ?? 0),
        badges: [...new Set([...was.badges, ...(add.badges ?? [])])].slice(
            -KEPT_BADGES
        ),
        level: Math.max(was.level, add.level ?? 0),
    };
    try {
        localStorage.setItem(key(userId), JSON.stringify(next));
    } catch {
        // Private browsing: the retried save still carries it.
    }
};
