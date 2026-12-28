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
  if (facts.friend) ready.push("friend");
  if (facts.backlog > 0) ready.push("next");
  // Not the question the last game had, where there's another to ask.
  return ready.find((kind) => kind !== facts.last_offer) ?? ready[0] ?? null;
};

export const createFollowUpsService = (
  repo: FollowUpsRepository,
  notifications: Pick<NotificationsRepository, "raiseOnce">,
) => ({
  /** Remembered as it's made rather than when it's answered, so one that's
   *  ignored doesn't come back either. */
  async offer(userId: string, input: FollowUpInput): Promise<FollowUpAnswer> {
    const facts = await repo.facts(userId, input.gameId);
    const offer = facts && offerFor(facts, input);
    if (!offer || !(await repo.claim(userId, input.gameId, offer))) {
      return { offer: null };
    }
    return offer === "friend" && facts.friend
      ? { offer, friend: facts.friend }
      : { offer };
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
});

export type FollowUpsService = ReturnType<typeof createFollowUpsService>;
