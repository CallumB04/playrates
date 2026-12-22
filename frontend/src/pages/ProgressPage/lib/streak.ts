import type { Progress } from "@playrates/shared";

type StreakState = Progress["streak"];

const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const FRIDAY = 5;

/** From Friday, a week still empty says so. */
export const isAtRisk = (
    streak: Pick<StreakState, "thisWeek" | "weeks">,
    now: Date
): boolean => !streak.thisWeek && streak.weeks > 0 && now.getDay() >= FRIDAY;

export interface MonthOfWeeks {
    label: string;
    weeks: StreakState["history"];
}

/** Columns by month, as a contribution graph has them by week. */
export const weeksByMonth = (
    history: StreakState["history"]
): MonthOfWeeks[] => {
    const months: MonthOfWeeks[] = [];
    for (const w of history) {
        const label = MONTH.format(new Date(`${w.week}T12:00:00`)).slice(0, 3);
        const last = months.at(-1);
        if (last?.label === label) last.weeks.push(w);
        else months.push({ label, weeks: [w] });
    }
    return months;
};
