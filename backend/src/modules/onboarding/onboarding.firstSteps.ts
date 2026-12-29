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
  review: ({ review_id, review_title, review_cover }) =>
    review_id === null || review_title === null
      ? null
      : {
          about: "review",
          gameId: review_id,
          gameTitle: review_title,
          coverUrl: review_cover,
        },
  friends: ({ friends }) => (friends === 0 ? { about: "friends" } : null),
  look: ({ look }) => (look ? null : { about: "look" }),
  lists: ({ lists, games }) =>
    lists === 0 && games >= A_FEW_GAMES ? { about: "lists" } : null,
  tasks: () => ({ about: "tasks" }),
};

/** What they came to do first, then what goes with it. */
const ORDER: Record<"played" | "backlog" | "new", FirstStep["about"][]> = {
  // prettier-ignore
  played: [
    "rate", "log", "favourites", "friends", "spin", "review",
    "wishlist", "look", "backlog", "find", "tasks", "lists",
  ],
  // prettier-ignore
  backlog: [
    "backlog", "spin", "rate", "friends", "wishlist", "favourites",
    "review", "look", "log", "find", "tasks", "lists",
  ],
  // prettier-ignore
  new: [
    "wishlist", "find", "rate", "friends", "favourites", "spin",
    "review", "look", "log", "backlog", "tasks", "lists",
  ],
};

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
  /** Run daily: up to eight nudges in someone's first four weeks, each about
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
