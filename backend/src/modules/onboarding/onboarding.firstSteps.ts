import type { FirstStep } from "@playrates/shared";
import type { FirstStepsRow } from "../../types/database.types.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import type { OnboardingRepository } from "./onboarding.repository.js";

/** Past this, someone logging games doesn't need asking to log more. */
const A_FEW_GAMES = 3;

/** Each nudge, or null when they've done it or it has nothing to go on. */
const NUDGES: {
  [K in FirstStep["about"]]: (
    row: FirstStepsRow,
  ) => Extract<FirstStep, { about: K }> | null;
} = {
  rate: ({ rate_id, rate_title, rate_cover }) =>
    rate_id === null || rate_title === null
      ? null
      : {
          about: "rate",
          gameId: rate_id,
          gameTitle: rate_title,
          coverUrl: rate_cover,
        },
  log: ({ games }) => (games < A_FEW_GAMES ? { about: "log", games } : null),
  backlog: ({ backlog }) => (backlog === 0 ? { about: "backlog" } : null),
  // One game is no choice to be stuck on, and one on the go is enough.
  spin: ({ backlog, playing }) =>
    backlog > 1 && playing === 0 ? { about: "spin", games: backlog } : null,
  find: ({ wishlist }) => (wishlist === 0 ? { about: "find" } : null),
  wishlist: ({ wish_id, wish_title, wish_cover, wish_date }) =>
    wish_id === null || wish_title === null || wish_date === null
      ? null
      : {
          about: "wishlist",
          gameId: wish_id,
          gameTitle: wish_title,
          coverUrl: wish_cover,
          releaseDate: wish_date,
        },
  favourites: ({ favourites, games }) =>
    favourites === 0 && games >= A_FEW_GAMES ? { about: "favourites" } : null,
};

/** What they came to do first, then what goes with it. */
const ORDER = {
  played: ["rate", "log", "favourites", "spin", "wishlist"],
  backlog: ["backlog", "spin", "rate", "wishlist", "favourites"],
  new: ["wishlist", "find", "rate", "favourites", "spin"],
} as const satisfies Record<string, FirstStep["about"][]>;

/** What to say to someone today, or null when there's nothing they need. */
export const firstStepFor = (row: FirstStepsRow): FirstStep | null => {
  const order =
    row.aim === "backlog" || row.aim === "new" ? ORDER[row.aim] : ORDER.played;
  for (const about of order) {
    if (row.told.includes(about)) continue;
    const nudge = NUDGES[about](row);
    if (nudge) return nudge;
  }
  return null;
};

export const createFirstSteps = (
  repo: Pick<OnboardingRepository, "firstSteps">,
  notifications: Pick<NotificationsRepository, "raiseOnce">,
) => ({
  /** Run daily: up to four nudges in someone's first two weeks, each about
   *  something else. The bell only, and safe to run twice. */
  async nudge(now = new Date()): Promise<{ firstSteps: number }> {
    const drafts = (await repo.firstSteps(now.toISOString())).flatMap((row) => {
      const step = firstStepFor(row);
      return step
        ? [
            {
              userId: row.user_id,
              kind: "first_steps" as const,
              data: { ...step },
              dedupeKey: `first_steps:${step.about}`,
            },
          ]
        : [];
    });
    if (drafts.length === 0) return { firstSteps: 0 };
    return { firstSteps: (await notifications.raiseOnce(drafts)).length };
  },
});

export type FirstSteps = ReturnType<typeof createFirstSteps>;
