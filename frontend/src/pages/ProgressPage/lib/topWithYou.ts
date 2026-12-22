import type { LeaderboardRow } from "@playrates/shared";

/** The first five, and you after them if you're further down. */
export const topWithYou = (rows: LeaderboardRow[]): LeaderboardRow[] => {
    const you = rows.find((r) => r.isYou);
    const top = rows.slice(0, 5);
    return you && !top.includes(you) ? [...top, you] : top;
};
