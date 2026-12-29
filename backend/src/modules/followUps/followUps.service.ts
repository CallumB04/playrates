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

/** The one that suits what they just did, if either does. */
const offerFor = (
  facts: FollowUpFactsRow,
  { loved, finished }: FollowUpInput,
): FollowUp | null => {
  if (
    loved &&
    (facts.rating ?? 0) >= FAVOURITE_OFFER_RATING &&
    !facts.favourite &&
    !facts.adult &&
    facts.favourites < MAX_FAVOURITE_GAMES
  )
    return "favourite";
  if (!finished || !facts.finished) return null;
  const ready: FollowUp[] = [];
  if (!facts.reviewed) ready.push("review");
  if (facts.backlog > 0) ready.push("next");
  // Not the question the last game had, where there's another to ask.
  return ready.find((kind) => kind !== facts.last_offer) ?? ready[0] ?? null;
};

export const createFollowUpsService = (
  repo: FollowUpsRepository,
  notifications: Pick<NotificationsRepository, "raiseOnce">,
) => {
  const tellOfFriend = async (
    userId: string,
    gameId: number,
    facts: FollowUpFactsRow,
  ) => {
    if (!facts.friend_id || facts.friend_review_id === null || facts.adult)
      return;
    await notifications.raiseOnce([
      {
        userId,
        kind: "friend_review",
        actorId: facts.friend_id,
        data: {
          gameId,
          gameTitle: facts.title,
          coverUrl: facts.cover_url,
          reviewId: facts.friend_review_id,
        },
        dedupeKey: `friend_review:${gameId}`,
      },
    ]);
  };

  return {
    /** What to say on the page, if anything. A friend's review of what they've
     *  finished goes in the bell instead, where it waits to be read.
     *
     *  Remembered as it's made rather than when it's answered, so one that's
     *  ignored doesn't come back either. */
    async offer(userId: string, input: FollowUpInput): Promise<FollowUpAnswer> {
      const facts = await repo.facts(userId, input.gameId);
      const offer = facts && offerFor(facts, input);
      if (input.finished && facts?.finished)
        await tellOfFriend(userId, input.gameId, facts);
      return {
        offer:
          offer && (await repo.claim(userId, input.gameId, offer))
            ? offer
            : null,
      };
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

    /** Run daily: "Three people here love Celeste too", once to each member. */
    async sayLovedToo(now = new Date()): Promise<{ lovedToo: number }> {
      const members = await repo.claimLovedToo(now.toISOString());
      if (members.length === 0) return { lovedToo: 0 };
      const raised = await notifications.raiseOnce(
        members.map((m) => ({
          userId: m.user_id,
          kind: "loved_too" as const,
          data: {
            gameId: m.game_id,
            gameTitle: m.title,
            coverUrl: m.cover_url,
            people: m.people,
          },
          dedupeKey: "loved_too",
        })),
      );
      return { lovedToo: raised.length };
    },
  };
};

export type FollowUpsService = ReturnType<typeof createFollowUpsService>;
