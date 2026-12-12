import {
  chestRange,
  chestStepFor,
  chestTokens,
  nextDay,
  type DailyChest,
  type OpenedChest,
} from "@playrates/shared";
import { localDay } from "../progress/progress.logic.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import type { ChestRow, ChestsRepository } from "./chests.repository.js";

const stateOf = (
  today: string,
  step: number,
  opened: ChestRow | null,
): DailyChest => {
  const nextStep = opened
    ? chestStepFor({ day: today, step }, nextDay(today))
    : step;
  return {
    day: today,
    opened: opened !== null,
    step,
    range: chestRange(step),
    tokens: opened?.tokens ?? null,
    next: { step: nextStep, range: chestRange(nextStep) },
  };
};

export const createChestsService = (
  repo: ChestsRepository,
  profiles: Pick<ProfilesRepository, "findById">,
  /** A roll in [0, 1); fixed in tests. */
  roll: () => number = Math.random,
  now: () => Date = () => new Date(),
) => {
  /** The caller's local date, by the time zone on their profile. */
  const today = async (userId: string) => {
    const profile = await profiles.findById(userId);
    return localDay(now().toISOString(), profile?.timezone || "UTC");
  };

  return {
    async today(userId: string): Promise<DailyChest> {
      const day = await today(userId);
      const last = await repo.last(userId);
      const openedToday = last?.day === day ? last : null;
      return stateOf(day, chestStepFor(last, day), openedToday);
    },

    async open(userId: string): Promise<OpenedChest> {
      const day = await today(userId);
      const last = await repo.last(userId);
      const step = chestStepFor(last, day);
      const opened = await repo.open(userId, {
        day,
        step,
        tokens: chestTokens(step, roll()),
      });
      return { ...stateOf(day, opened.step, opened), fresh: opened.fresh };
    },
  };
};

export type ChestsService = ReturnType<typeof createChestsService>;
