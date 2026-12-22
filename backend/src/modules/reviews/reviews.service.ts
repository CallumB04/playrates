import type {
  Paginated,
  Pagination,
  Review,
  ReviewInput,
  ReviewWithAuthor,
} from "@playrates/shared";
import type { ReviewSort } from "@playrates/shared";
import {
  canSeeProfile,
  isUpvoteMilestone,
  reviewBodyOf,
  type ReactionState,
} from "@playrates/shared";
import {
  react,
  reactionStates,
  type ReactionsFor,
} from "../../lib/reactions.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import { reviewUpvotesKey } from "../notifications/notifications.mapper.js";
import { createArtworkLookup } from "../games/artwork.js";
import { AppError } from "../../lib/AppError.js";
import { paginate, toRange } from "../../lib/pagination.js";
import {
  isOnline,
  toAccent,
  toProfileVisibility,
} from "../profiles/profiles.mapper.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { GameLogsRepository } from "../game-logs/gameLogs.repository.js";
import { pickLegacyLog } from "../game-logs/legacyLog.js";
import { toReview } from "./reviews.mapper.js";
import type { ProfileGate } from "../profiles/profileGate.js";
import type { BlocksRepository } from "../friends/blocks.repository.js";
import type { FriendsRepository } from "../friends/friends.repository.js";
import type {
  ReviewRowJoined,
  ReviewsRepository,
} from "./reviews.repository.js";

const severalLogs = () =>
  AppError.conflict(
    "several_logs",
    "This game has a log per platform now. Refresh to edit them.",
  );

export const createReviewsService = (
  repo: ReviewsRepository,
  profiles: ProfilesRepository,
  games: GamesRepository,
  gameLogs: GameLogsRepository,
  notifications: NotificationsRepository,
  gate: ProfileGate,
  friends: FriendsRepository,
  reactionsFor: ReactionsFor,
  blocks: Pick<BlocksRepository, "between" | "hiddenFrom">,
) => {
  /** Whoever the viewer has blocked, or been blocked by. */
  const hiddenFrom = async (viewerId?: string): Promise<Set<string>> =>
    viewerId ? blocks.hiddenFrom(viewerId) : new Set();

  /** Opt-in, so signed out and unknown both mean no. */
  const canSeeExplicit = async (viewerId?: string): Promise<boolean> =>
    viewerId
      ? ((await profiles.findById(viewerId))?.show_sexual_content ?? false)
      : false;

  /**
   * The view carries the author and the rating, so this is a pure mapping. A
   * missing author falls back to a placeholder — the FK should prevent it, but
   * one bad row shouldn't take down the listing.
   */
  /** The authors among these rows whose profiles the viewer may see. One
   *  friends lookup for the page, and only when a friends-only author is on
   *  it. */
  const visibleAuthors = async (
    viewerId: string | undefined,
    rows: ReviewRowJoined[],
  ): Promise<Set<string>> => {
    const visible = new Set<string>();
    const friendsOnly: string[] = [];
    for (const row of rows) {
      const visibility = toProfileVisibility(
        row.author_profile_visibility ?? undefined,
      );
      const isOwner = row.user_id === viewerId;
      if (canSeeProfile(visibility, { isOwner, isFriend: false })) {
        visible.add(row.user_id);
      } else if (visibility === "friends" && viewerId) {
        friendsOnly.push(row.user_id);
      }
    }
    if (viewerId && friendsOnly.length > 0) {
      const accepted = new Set(
        (await friends.listForUser(viewerId))
          .filter((f) => f.status === "accepted")
          .map((f) => (f.user_a_id === viewerId ? f.user_b_id : f.user_a_id)),
      );
      for (const id of friendsOnly) if (accepted.has(id)) visible.add(id);
    }
    return visible;
  };

  /** Per-viewer, so it can't live on the view. One query for the page rather
   *  than one per review. */
  const withAuthors = (
    rows: ReviewRowJoined[],
    stateOf: (id: number, voteCount: number) => ReactionState,
    visible: Set<string>,
    hidingOnline: Set<string>,
  ): ReviewWithAuthor[] =>
    rows.map((row) => {
      const shown = visible.has(row.user_id);
      return {
        ...toReview(row),
        author: shown
          ? {
              id: row.user_id,
              username: row.author_username ?? "Unknown user",
              avatarUrl: row.author_avatar_url ?? null,
              accent: toAccent(row.author_accent),
              online:
                !!row.author_last_seen_at &&
                !hidingOnline.has(row.user_id) &&
                isOnline(row.author_last_seen_at),
            }
          : null,
        // The verdict stays with the review; the log behind it is profile.
        rating: row.rating === null ? null : Number(row.rating),
        hoursPlayed:
          shown && row.hours_played !== null ? Number(row.hours_played) : null,
        status: shown ? row.status : null,
        playedStatus: shown ? row.played_status : null,
        platform: shown ? row.platform_slug : null,
        system: shown ? row.system_slug : null,
        game: {
          id: row.game_id,
          title: row.game_title,
          coverUrl: row.game_cover_url,
        },
        ...stateOf(row.id, Number(row.vote_count ?? 0)),
      };
    });

  /** The page's votes and visible authors, side by side. */
  const artworkFor = createArtworkLookup(games);

  const present = async (
    viewerId: string | undefined,
    rows: ReviewRowJoined[],
  ): Promise<ReviewWithAuthor[]> => {
    const [stateOf, visible, art, hidingOnline] = await Promise.all([
      reactionStates(
        repo.reactions,
        viewerId,
        rows.map((r) => r.id),
      ),
      visibleAuthors(viewerId, rows),
      artworkFor(rows.map((r) => r.game_id)),
      profiles.hidingOnline(rows.map((r) => r.user_id)),
    ]);
    return withAuthors(rows, stateOf, visible, hidingOnline).map((review) => ({
      ...review,
      game: { ...review.game, artworkUrl: art.get(review.game.id) ?? null },
    }));
  };

  return {
    /** One review, on a page of its own. Missing to anyone who couldn't
     *  see it in a listing: a private one to all but its author, one of an
     *  adult game to those who haven't chosen to see them, and one across a
     *  block to either side of it. */
    async getById(
      id: number,
      viewerId: string | undefined,
    ): Promise<ReviewWithAuthor> {
      const row = await repo.findById(id);
      if (
        !row ||
        (!row.is_public && row.user_id !== viewerId) ||
        (row.game_has_sexual_content && !(await canSeeExplicit(viewerId))) ||
        (viewerId &&
          viewerId !== row.user_id &&
          (await blocks.between(viewerId, row.user_id)))
      ) {
        throw AppError.notFound("Review");
      }
      return (await present(viewerId, [row]))[0]!;
    },

    async listByGame(
      gameId: number,
      viewerId: string | undefined,
      pagination: Pagination,
      sort?: ReviewSort,
    ): Promise<Paginated<ReviewWithAuthor>> {
      const [game, hidden] = await Promise.all([
        games.findById(gameId),
        hiddenFrom(viewerId),
      ]);
      // Missing, as the game is, to anyone who hasn't chosen to see it.
      if (
        !game ||
        (game.has_sexual_content && !(await canSeeExplicit(viewerId)))
      ) {
        throw AppError.notFound("Game");
      }

      const { from, to } = toRange(pagination);
      const { rows, total } = await repo.listByGame(
        gameId,
        viewerId,
        from,
        to,
        sort,
        hidden,
      );
      const shown = rows.filter((r) => !hidden.has(r.user_id));
      return paginate(await present(viewerId, shown), pagination, total);
    },

    async listByUsername(
      username: string,
      viewerId: string | undefined,
      pagination: Pagination,
    ): Promise<Paginated<ReviewWithAuthor>> {
      const profile = await gate(username, viewerId);

      const { from, to } = toRange(pagination);
      const { rows, total } = await repo.listByUser(
        profile.id,
        viewerId,
        from,
        to,
        await canSeeExplicit(viewerId),
      );
      return paginate(await present(viewerId, rows), pagination, total);
    },

    /** The reviews a member pinned to their profile, in their order. One
     *  since deleted, made private to this viewer, or of an adult game the
     *  viewer hasn't chosen to see, is left out. */
    async pinnedFor(
      username: string,
      viewerId: string | undefined,
    ): Promise<ReviewWithAuthor[]> {
      const profile = await gate(username, viewerId);
      const explicit = await canSeeExplicit(viewerId);
      const rows = (
        await Promise.all(
          (profile.pinned_reviews ?? []).map((id) => repo.findById(Number(id))),
        )
      ).filter(
        (r): r is ReviewRowJoined =>
          !!r &&
          r.user_id === profile.id &&
          (r.is_public || viewerId === profile.id) &&
          (explicit || !r.game_has_sexual_content),
      );
      return present(viewerId, rows);
    },

    /** The site-wide feed. Public reviews only, newest first. */
    async listRecent(
      pagination: Pagination,
      viewerId?: string,
    ): Promise<Paginated<ReviewWithAuthor>> {
      const { from, to } = toRange(pagination);
      const [explicit, hidden] = await Promise.all([
        canSeeExplicit(viewerId),
        hiddenFrom(viewerId),
      ]);
      const { rows, total } = await repo.listRecent(from, to, explicit, hidden);
      const shown = rows.filter((r) => !hidden.has(r.user_id));
      return paginate(await present(viewerId, shown), pagination, total);
    },

    /** One reaction per person per review, by primary key: the same one
     *  again takes it back, another swaps it. */
    async toggleVote(
      userId: string,
      reviewId: number,
      reaction?: string,
    ): Promise<ReactionState> {
      const review = await repo.findById(reviewId);
      // As missing to vote on as it is to read.
      if (
        !review ||
        (!review.is_public && review.user_id !== userId) ||
        (review.game_has_sexual_content && !(await canSeeExplicit(userId))) ||
        (await blocks.between(userId, review.user_id))
      ) {
        throw AppError.notFound("Review");
      }
      // A vote says someone else found it useful; the author always does.
      if (review.user_id === userId) {
        throw AppError.forbidden("You cannot react to your own review");
      }

      const { state, added } = await react(
        repo.reactions,
        reactionsFor,
        userId,
        reviewId,
        reaction,
      );
      const voteCount = state.voteCount;

      if (added && isUpvoteMilestone(voteCount)) {
        await notifications.raiseMilestone(
          review.user_id,
          "review_upvote_milestone",
          reviewUpvotesKey(reviewId),
          voteCount,
          {
            reviewId,
            gameId: review.game_id,
            gameTitle: review.game_title,
            coverUrl: review.game_cover_url,
            ...(review.game_has_sexual_content ? { adult: true } : {}),
          },
        );
      }

      return state;
    },

    /** The review on one of the caller's logs. */
    async getForLog(userId: string, logId: number): Promise<Review> {
      const row = await repo.findByLog(logId);
      if (!row || row.user_id !== userId) throw AppError.notFound("Review");
      return toReview(row);
    },

    /* A review is written from a log and shown beside its rating and hours,
       and it goes when the log does. 404 rather than 403 on someone else's
       log: it shouldn't be told apart from one that doesn't exist. */
    async upsertForLog(
      userId: string,
      logId: number,
      input: ReviewInput,
    ): Promise<{ review: Review; created: boolean }> {
      const log = await gameLogs.findOwn(userId, logId);
      if (!log) throw AppError.notFound("Game log");

      const { row, created } = await repo.upsertForLog(
        userId,
        log.game_id,
        log.id,
        {
          // A tab from before formatting sends plain text alone, and what it
          // saves is the newest version, so the formatting goes.
          body: input.richBody ? reviewBodyOf(input.richBody) : input.body,
          rich_body: input.richBody ?? null,
          is_public: input.isPublic,
          contains_spoilers: input.containsSpoilers,
        },
      );
      return { review: toReview(row), created };
    },

    async deleteForLog(userId: string, logId: number): Promise<void> {
      const existing = await repo.findByLog(logId);
      if (!existing || existing.user_id !== userId) {
        throw AppError.notFound("Review");
      }
      await repo.remove(existing.id);
    },

    /* By game, from clients written when a game had one log. */
    async getOwn(userId: string, gameId: number): Promise<Review> {
      const row = await repo.findByUserAndGame(userId, gameId);
      if (!row) throw AppError.notFound("Review");
      return toReview(row);
    },

    async upsertOwn(
      userId: string,
      gameId: number,
      input: ReviewInput,
    ): Promise<{ review: Review; created: boolean }> {
      const game = await games.findById(gameId);
      if (!game) throw AppError.notFound("Game");

      const pick = pickLegacyLog(
        await gameLogs.listByUserAndGame(userId, gameId),
      );
      if (pick.kind === "none") {
        throw AppError.validation("Log this game before reviewing it");
      }
      if (pick.kind === "several") throw severalLogs();
      return this.upsertForLog(userId, pick.log.id, input);
    },

    async deleteOwn(userId: string, gameId: number): Promise<void> {
      const pick = pickLegacyLog(
        await gameLogs.listByUserAndGame(userId, gameId),
      );
      if (pick.kind === "several") throw severalLogs();
      const existing =
        pick.kind === "one" ? await repo.findByLog(pick.log.id) : null;
      if (!existing) throw AppError.notFound("Review");
      await repo.remove(existing.id);
    },
  };
};

export type ReviewsService = ReturnType<typeof createReviewsService>;
