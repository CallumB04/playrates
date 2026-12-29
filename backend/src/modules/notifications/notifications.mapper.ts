import {
  ANNOUNCEMENT_TONES,
  replyReasonOf,
  type AnnouncementTone,
  type AppNotification,
  type FirstStep,
  type FriendRelation,
} from "@playrates/shared";
import { toFriendUser } from "../friends/friends.mapper.js";
import type { NotificationRowWithActor } from "./notifications.repository.js";

/** One pending request between a pair, so the pair identifies it. */
export const friendRequestKey = (actorId: string): string =>
  `friend_request:${actorId}`;

/** Unfriending and befriending again resurfaces the one row. */
export const friendAcceptedKey = (actorId: string): string =>
  `friend_accepted:${actorId}`;

/** One per reply, so deleting the reply can take its notification too. */
export const communityReplyKey = (messageId: number): string =>
  `community_reply:${messageId}`;

/** One per follower and thread, counting up until they look. */
export const followedThreadKey = (threadId: number): string =>
  `thread_follow:${threadId}`;

/** One per message or review, raised again in place at each milestone. */
export const communityUpvotesKey = (messageId: number): string =>
  `community_upvotes:${messageId}`;
export const reviewUpvotesKey = (reviewId: number): string =>
  `review_upvotes:${reviewId}`;
/** The migration's game_list_clear_notifications matches this form. */
export const listUpvotesKey = (listId: number): string =>
  `list_upvotes:${listId}`;
/** One per grid, which is one per person. */
export const gaming25LovesKey = (ownerId: string): string =>
  `gaming_25_loves:${ownerId}`;

/** One row, raised again in place at the next five. */
export const gaming25NudgeKey = "gaming_25_nudge";

const num = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const str = (value: unknown): string | null =>
  typeof value === "string" ? value : null;

/** A first two weeks' nudge as it was raised, or null where it's missing
 *  what it needs, or is about something this build doesn't know. */
const firstStepOf = (data: Record<string, unknown>): FirstStep | null => {
  const gameId = num(data.gameId);
  const gameTitle = str(data.gameTitle);
  const game =
    gameId !== null && gameTitle
      ? { gameId, gameTitle, coverUrl: str(data.coverUrl) }
      : null;
  const games = num(data.games);
  const releaseDate = str(data.releaseDate);
  switch (data.about) {
    case "rate":
      return game && { about: "rate", ...game };
    case "review":
      return game && { about: "review", ...game };
    case "wishlist":
      return game && releaseDate
        ? { about: "wishlist", ...game, releaseDate }
        : null;
    case "log":
    case "spin":
      return games === null ? null : { about: data.about, games };
    case "backlog":
    case "find":
    case "favourites":
    case "friends":
    case "look":
    case "lists":
    case "tasks":
      return { about: data.about };
    default:
      return null;
  }
};

/** Resolves the caller's current relationship with an actor. Supplied by the
 *  service so the mapper stays pure. */
export type RelationLookup = (actorId: string) => FriendRelation | null;

/**
 * Rows are snake_case and kind-agnostic; the API hands out a discriminated
 * union. A kind this build doesn't know maps to `unknown` rather than
 * throwing — a client one deploy behind should show a plain row, not a 500.
 */
export const toNotification = (
  row: NotificationRowWithActor,
  relationOf: RelationLookup,
  now = Date.now(),
): AppNotification => {
  const base = {
    id: row.id,
    createdAt: row.created_at,
    readAt: row.read_at,
    archivedAt: row.archived_at,
  };

  switch (row.kind) {
    case "welcome":
      return { ...base, kind: "welcome" };

    case "friend_request":
      // The actor cascades away with their profile, so a row without one is
      // a friend request from nobody. Nothing to render, nothing to act on.
      if (!row.actor) return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "friend_request",
        actor: toFriendUser(row.actor, now),
        relation: relationOf(row.actor.id),
      };

    case "friend_accepted":
      if (!row.actor) return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "friend_accepted",
        actor: toFriendUser(row.actor, now),
      };

    case "community_reply": {
      const threadId = num(row.data.threadId);
      const messageId = num(row.data.messageId);
      const threadTitle = str(row.data.threadTitle);
      if (
        !row.actor ||
        threadId === null ||
        messageId === null ||
        !threadTitle
      ) {
        return { ...base, kind: "unknown" };
      }
      return {
        ...base,
        kind: "community_reply",
        reason: replyReasonOf(row.data.reason),
        actor: toFriendUser(row.actor, now),
        threadId,
        threadTitle,
        messageId,
        excerpt: str(row.data.excerpt) ?? "",
      };
    }

    case "community_thread_activity": {
      const threadId = num(row.data.threadId);
      const threadTitle = str(row.data.threadTitle);
      if (threadId === null || !threadTitle) {
        return { ...base, kind: "unknown" };
      }
      return {
        ...base,
        kind: "community_thread_activity",
        threadId,
        threadTitle,
        gameTitle: str(row.data.gameTitle),
        coverUrl: str(row.data.coverUrl),
        count: Math.max(1, num(row.data.count) ?? 1),
        ...(row.data.following === true ? { following: true } : {}),
      };
    }

    case "community_upvote_milestone": {
      const threadId = num(row.data.threadId);
      const messageId = num(row.data.messageId);
      const milestone = num(row.data.milestone);
      const threadTitle = str(row.data.threadTitle);
      if (
        threadId === null ||
        messageId === null ||
        milestone === null ||
        !threadTitle
      ) {
        return { ...base, kind: "unknown" };
      }
      return {
        ...base,
        kind: "community_upvote_milestone",
        threadId,
        threadTitle,
        messageId,
        excerpt: str(row.data.excerpt) ?? "",
        milestone,
      };
    }

    case "review_upvote_milestone": {
      const reviewId = num(row.data.reviewId);
      const gameId = num(row.data.gameId);
      const milestone = num(row.data.milestone);
      const gameTitle = str(row.data.gameTitle);
      if (
        reviewId === null ||
        gameId === null ||
        milestone === null ||
        !gameTitle
      ) {
        return { ...base, kind: "unknown" };
      }
      return {
        ...base,
        kind: "review_upvote_milestone",
        reviewId,
        gameId,
        gameTitle,
        coverUrl: str(row.data.coverUrl),
        milestone,
      };
    }

    case "list_upvote_milestone": {
      const listId = num(row.data.listId);
      const milestone = num(row.data.milestone);
      const listName = str(row.data.listName);
      const username = str(row.data.username);
      if (listId === null || milestone === null || !listName || !username) {
        return { ...base, kind: "unknown" };
      }
      return {
        ...base,
        kind: "list_upvote_milestone",
        listId,
        listName,
        username,
        milestone,
      };
    }

    case "referral_joined": {
      const username = str(row.data.username);
      if (!username) return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "referral_joined",
        actor: row.actor ? toFriendUser(row.actor, now) : null,
        username,
      };
    }

    case "referral_active": {
      const username = str(row.data.username);
      const xp = num(row.data.xp);
      const tokens = num(row.data.tokens);
      if (!username || xp === null || tokens === null)
        return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "referral_active",
        actor: row.actor ? toFriendUser(row.actor, now) : null,
        username,
        xp,
        tokens,
      };
    }

    case "streak_at_risk": {
      const weeks = num(row.data.weeks);
      const endsAt = str(row.data.endsAt);
      if (weeks === null || !endsAt) return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "streak_at_risk",
        weeks,
        shield: row.data.shield === true,
        endsAt,
      };
    }

    case "task_nearly_done": {
      const period = str(row.data.period);
      const quest = str(row.data.quest);
      const label = str(row.data.label);
      const count = num(row.data.count);
      const target = num(row.data.target);
      const endsAt = str(row.data.endsAt);
      if (
        (period !== "week" && period !== "month") ||
        !quest ||
        !label ||
        count === null ||
        target === null ||
        !endsAt
      ) {
        return { ...base, kind: "unknown" };
      }
      return {
        ...base,
        kind: "task_nearly_done",
        period,
        quest,
        label,
        count,
        target,
        xp: num(row.data.xp) ?? 0,
        tokens: num(row.data.tokens) ?? 0,
        endsAt,
      };
    }

    case "gift_received": {
      const username = str(row.data.username);
      const item = str(row.data.item);
      if (!username || !item) return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "gift_received",
        actor: row.actor ? toFriendUser(row.actor, now) : null,
        username,
        item,
      };
    }

    case "gaming_25_love_milestone": {
      const milestone = num(row.data.milestone);
      const username = str(row.data.username);
      if (milestone === null || !username) {
        return { ...base, kind: "unknown" };
      }
      return { ...base, kind: "gaming_25_love_milestone", username, milestone };
    }

    case "gaming_25_nudge": {
      const games = num(row.data.games);
      if (games === null) return { ...base, kind: "unknown" };
      return { ...base, kind: "gaming_25_nudge", games };
    }

    case "tasks_ending": {
      const period = str(row.data.period);
      const done = num(row.data.done);
      const total = num(row.data.total);
      const endsAt = str(row.data.endsAt);
      if (
        (period !== "week" && period !== "month") ||
        done === null ||
        total === null ||
        !endsAt
      ) {
        return { ...base, kind: "unknown" };
      }
      return { ...base, kind: "tasks_ending", period, done, total, endsAt };
    }

    case "feedback_ask":
      return { ...base, kind: "feedback_ask" };

    case "first_steps": {
      const step = firstStepOf(row.data);
      return step
        ? { ...base, kind: "first_steps", step }
        : { ...base, kind: "unknown" };
    }

    case "game_out": {
      const gameId = num(row.data.gameId);
      const gameTitle = str(row.data.gameTitle);
      if (gameId === null || !gameTitle) return { ...base, kind: "unknown" };
      return {
        ...base,
        kind: "game_out",
        gameId,
        gameTitle,
        coverUrl: str(row.data.coverUrl),
        finished: str(row.data.finished),
      };
    }

    case "badge_earned": {
      const badge = str(row.data.badge);
      const metal = num(row.data.metal);
      if (!badge || metal === null) return { ...base, kind: "unknown" };
      return { ...base, kind: "badge_earned", badge, metal };
    }

    case "wrapped_ready": {
      const year = num(row.data.year);
      if (year === null) return { ...base, kind: "unknown" };
      return { ...base, kind: "wrapped_ready", year };
    }

    case "giveaway_started":
    case "giveaway_friends":
    case "giveaway_ending":
    case "giveaway_results":
    case "giveaway_won": {
      const slug = str(row.data.slug);
      const name = str(row.data.name);
      const drawPrize = num(row.data.drawPrize);
      const invitePrize = num(row.data.invitePrize);
      if (!slug || !name || drawPrize === null || invitePrize === null) {
        return { ...base, kind: "unknown" };
      }
      const about = { ...base, slug, name, drawPrize, invitePrize };
      switch (row.kind) {
        case "giveaway_friends": {
          const count = num(row.data.count);
          const tickets = num(row.data.tickets);
          if (count === null || tickets === null) {
            return { ...base, kind: "unknown" };
          }
          const names = Array.isArray(row.data.names) ? row.data.names : [];
          return {
            ...about,
            kind: "giveaway_friends",
            count,
            tickets,
            names: names.flatMap((n) => str(n) ?? []),
          };
        }
        case "giveaway_ending": {
          const days = num(row.data.days);
          const endsAt = str(row.data.endsAt);
          if (days === null || !endsAt) return { ...base, kind: "unknown" };
          return { ...about, kind: "giveaway_ending", days, endsAt };
        }
        case "giveaway_won":
          return {
            ...about,
            kind: "giveaway_won",
            prize: row.data.prize === "invites" ? "invites" : "draw",
          };
        case "giveaway_results":
          return { ...about, kind: "giveaway_results" };
        default:
          return { ...about, kind: "giveaway_started" };
      }
    }

    case "announcement": {
      const title = str(row.data.title);
      const body = str(row.data.body);
      if (!title || !body) return { ...base, kind: "unknown" };
      const tone = str(row.data.tone);
      if (tone === "event") {
        return {
          ...base,
          kind: "announcement",
          tone: "update",
          event: true,
          title,
          body,
          link: str(row.data.link),
          isTest: row.data.test === true,
        };
      }
      return {
        ...base,
        kind: "announcement",
        tone: (ANNOUNCEMENT_TONES as readonly string[]).includes(tone ?? "")
          ? (tone as Exclude<AnnouncementTone, "event">)
          : "info",
        title,
        body,
        link: str(row.data.link),
        isTest: row.data.test === true,
      };
    }

    default:
      return { ...base, kind: "unknown" };
  }
};

/** Where a notification about an adult game had a title, read as the end
 *  of its sentence ("replied to you in a thread about an adult game"). */
const HIDDEN_THREAD = "a thread about an adult game";
const HIDDEN_GAME = "an adult game";

/** A notification about an adult game, for someone who hasn't chosen to
 *  see them: still there, with what would name it left out. */
export const hideAdult = (n: AppNotification): AppNotification => {
  switch (n.kind) {
    case "community_reply":
    case "community_upvote_milestone":
      return { ...n, threadTitle: HIDDEN_THREAD, excerpt: "", hidden: true };
    case "community_thread_activity":
      return {
        ...n,
        threadTitle: HIDDEN_THREAD,
        gameTitle: null,
        coverUrl: null,
        hidden: true,
      };
    case "review_upvote_milestone":
      return { ...n, gameTitle: HIDDEN_GAME, coverUrl: null, hidden: true };
    default:
      return n;
  }
};
