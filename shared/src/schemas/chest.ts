/**
 * The daily chest: once a day in the member's own time zone, a few tokens.
 * Each day in a row it's opened takes it a step up; each day missed takes
 * it a step back, never further than the first. Every step is a small
 * range, so there's a little surprise, and the range is shown before it's
 * opened: nothing hidden, nothing staked.
 *
 * Opened every day it comes to about 40 tokens a week, against 25 to 40
 * from tasks; a few days a week, about 10.
 */
export const CHEST_STEPS = [
  { min: 1, max: 3 },
  { min: 2, max: 4 },
  { min: 3, max: 5 },
  { min: 4, max: 6 },
  { min: 5, max: 7 },
] as const;

export const MAX_CHEST_STEP = CHEST_STEPS.length;

export interface ChestRange {
  min: number;
  max: number;
}

export const chestRange = (step: number): ChestRange => {
  const at = Math.min(Math.max(step, 1), MAX_CHEST_STEP) - 1;
  return { ...CHEST_STEPS[at]! };
};

/** Whole days from one local date (YYYY-MM-DD) to another. */
export const daysBetween = (from: string, to: string): number =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
      86_400_000,
  );

/** The local date a day after this one. */
export const nextDay = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);

/** Today's step, from the last chest opened. */
export const chestStepFor = (
  last: { day: string; step: number } | null,
  today: string,
): number => {
  if (!last) return 1;
  const gap = daysBetween(last.day, today);
  if (gap <= 0) return last.step;
  if (gap === 1) return Math.min(last.step + 1, MAX_CHEST_STEP);
  // A step back for each day missed, from where it would have been.
  return Math.max(1, last.step - (gap - 1));
};

/** A whole number in the step's range, from a roll in [0, 1). */
export const chestTokens = (step: number, roll: number): number => {
  const { min, max } = chestRange(step);
  return min + Math.min(Math.floor(roll * (max - min + 1)), max - min);
};

export interface DailyChest {
  /** The member's local date. */
  day: string;
  opened: boolean;
  /** Today's step, from 1. */
  step: number;
  range: ChestRange;
  /** What it gave, once opened. */
  tokens: number | null;
  /** Tomorrow's step and range, if it's opened today. */
  next: { step: number; range: ChestRange };
  /** When the next chest can be opened: the start of the member's next
   *  day. Absent from an API older than it. */
  nextAt?: string;
}

export interface OpenedChest extends DailyChest {
  /** False when it was already open: a second tap pays nothing more. */
  fresh: boolean;
}
