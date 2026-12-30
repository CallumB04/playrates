import {
  FAVOURITE_OFFER_RATING,
  MAX_FAVOURITE_GAMES,
  type FollowUp,
  type FollowUpAnswer,
  type FollowUpInput,
} from "@playrates/shared";
import type { FollowUpFactsRow } from "../../types/database.types.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import type { FollowUpsRepository } from "./followUps.repository.js";

/** The one that suits what they just did, if any does. */
const offerFor = (
  facts: FollowUpFactsRow,
  { loved, done }: FollowUpInput,
): FollowUp | null => {
  if (
    loved &&
    (facts.rating ?? 0) >= FAVOURITE_OFFER_RATING &&
    !facts.favourite &&
    !facts.adult &&
    facts.favourites < MAX_FAVOURITE_GAMES
  )
    return "favourite";
  const isDone = done && facts.done;
  const ready: FollowUp[] = [];
  if (isDone && !facts.reviewed) ready.push("review");
  // Theirs first: a friend's review is only news once it's not a question.
  else if (
    (isDone || loved) &&
    facts.friend &&
    facts.friend_review_id !== null &&
    !facts.adult
  )
    ready.push("friend");
  if (isDone && facts.backlog > 0 && facts.playing === 0) ready.push("next");
  // Not the question the last game had, where there's another to ask.
  return ready.find((kind) => kind !== facts.last_offer) ?? ready[0] ?? null;
};

export const createFollowUpsService = (
  repo: FollowUpsRepository,
  notifications: Pick<NotificationsRepository, "raiseOnce">,
) => {
  return {
    /** What to say on the page, if anything.
     *
     *  Remembered as it's made rather than when it's answered, so one that's
     *  ignored doesn't come back either. */
    async offer(userId: string, input: FollowUpInput): Promise<FollowUpAnswer> {
      const facts = await repo.facts(userId, input.gameId);
      const offer = facts && offerFor(facts, input);
      if (!offer || !(await repo.claim(userId, input.gameId, offer)))
        return { offer: null };
      return offer === "friend"
        ? {
            offer,
            friend: {
              username: facts.friend!,
              reviewId: facts.friend_review_id!,
            },
          }
        : { offer };
    },

    /** Run daily: a game out today that they've been waiting for. */
    async sayGameOut(now = new Date()): Promise<{ gameOut: number }> {
      const news = await repo.gameNews(now.toISOString().slice(0, 10));
      if (news.length === 0) return { gameOut: 0 };
      const raised = await notifications.raiseOnce(
        news.map((n) => ({
          userId: n.user_id,
          kind: "game_out" as const,
          data: {
            about: n.about,
            gameId: n.game_id,
            gameTitle: n.title,
            coverUrl: n.cover_url,
            finished: n.finished,
          },
          dedupeKey: `game_out:${n.game_id}`,
        })),
      );
      return { gameOut: raised.length };
    },
  };
};

export type FollowUpsService = ReturnType<typeof createFollowUpsService>;
