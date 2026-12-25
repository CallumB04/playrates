import {
  periodsFor,
  questCount,
  questsOf,
  type Period,
} from "@playrates/shared";
import type { NotificationDraft } from "../notifications/notifications.repository.js";
import { localDay, shiftWeek, streakOf } from "./progress.logic.js";
import type { NudgeCandidate } from "./progress.repository.js";

/** From Friday a week left empty is worth a word. Monday is 0. */
export const STREAK_NUDGE_FROM = 4;
/** Tasks are nudged once their period has this long left. The job runs once
 *  a day, so the first run inside it comes 12 to 36 hours before the end:
 *  about a day, in every time zone. */
export const TASK_NUDGE_WITHIN_MS = 36 * 60 * 60 * 1000;
/** Only members seen this recently are nudged at all. */
export const NUDGE_ACTIVE_DAYS = 60;

export const streakNudgeKey = (week: Period): string =>
  `streak_at_risk:${week.key}`;
export const taskNudgeKey = (period: Period): string =>
  `tasks_ending:${period.key}`;

/** Monday 0 to Sunday 6, of a calendar date. */
const weekdayOf = (day: string): number =>
  (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/**
 * What to tell one member today, if anything: a streak about to be lost,
 * and tasks still to do with a day of the week or month left. Each is keyed to
 * its period, so raising it once is enough however often this runs.
 */
export const nudgesFor = (
  member: NudgeCandidate,
  now: Date,
): NotificationDraft[] => {
  const zone = member.timezone;
  const periods = periodsFor(now, zone);
  const drafts: NotificationDraft[] = [];

  const current = localDay(periods.week.start, zone);
  const streak = streakOf({
    weeks: member.weeks,
    used: member.shields,
    current,
    spare: member.spare,
  });
  if (
    streak.weeks >= 1 &&
    !streak.thisWeek &&
    weekdayOf(localDay(now.toISOString(), zone)) >= STREAK_NUDGE_FROM
  ) {
    // Next week's streak, if this one stays empty: a shield that would
    // cover the gap keeps it whole.
    const after = streakOf({
      weeks: member.weeks,
      used: member.shields,
      current: shiftWeek(current, 1),
      spare: member.spare,
    });
    drafts.push({
      userId: member.userId,
      kind: "streak_at_risk",
      data: {
        weeks: streak.weeks,
        shield: after.weeks >= streak.weeks,
        endsAt: periods.week.end,
        // For the email, which has no browser to tell it the member's day.
        zone,
      },
      dedupeKey: streakNudgeKey(periods.week),
    });
  }

  for (const [period, counts, swaps] of [
    [
      periods.week,
      member.weekCounts,
      member.swaps.filter((s) => s.period === periods.week.key),
    ],
    [periods.month, member.monthCounts, []],
  ] as const) {
    if (Date.parse(period.end) - now.getTime() > TASK_NUDGE_WITHIN_MS) continue;
    // None dealt, none seen: there's nothing to remind them of.
    const quests = questsOf(member.deals[period.key] ?? [], swaps);
    const done = quests.filter((q) => questCount(q, counts) >= q.target).length;
    if (done === quests.length) continue;
    drafts.push({
      userId: member.userId,
      kind: "tasks_ending",
      data: {
        period: period.kind,
        done,
        total: quests.length,
        endsAt: period.end,
      },
      dedupeKey: taskNudgeKey(period),
    });
  }

  return drafts;
};
