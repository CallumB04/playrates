import {
  canSeeProfile,
  levelFor,
  relationFor,
  type ActiveMember,
  type BlockedUser,
  type FriendActivity,
  type FriendEdge,
  type GameFan,
  type NewMember,
  type PeopleLikeYou,
  type SharedPlayer,
  type TasteMatch,
  type FriendRelation,
  type Paginated,
  type Pagination,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { paginate, toRange } from "../../lib/pagination.js";
import {
  isOnline,
  toAccent,
  toProfileVisibility,
} from "../profiles/profiles.mapper.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";
import {
  friendAcceptedKey,
  friendRequestKey,
} from "../notifications/notifications.mapper.js";
import type { NotificationsRepository } from "../notifications/notifications.repository.js";
import { toFriendUser } from "./friends.mapper.js";
import { createArtworkLookup } from "../games/artwork.js";
import { keptTone } from "../games/artTone.js";
import { toGame } from "../games/games.mapper.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { ProfileGate } from "../profiles/profileGate.js";
import type { GameRow, ProfileRow } from "../../types/database.types.js";
import type {
  FriendProfileRow,
  FriendshipWithUsers,
  FriendsRepository,
} from "./friends.repository.js";
import type { BlocksRepository } from "./blocks.repository.js";

/** The edge as `viewerId` sees it — the embedded user is always the other
 *  party, and pending reads as sent or received depending on the side. A
 *  declined request still reads as sent to whoever sent it, so a decline
 *  is never announced, and as nothing to whoever declined it. */
const toEdge = (
  row: FriendshipWithUsers,
  viewerId: string,
  /** Whether it's them asking, so a friend's friends-only presence shows. */
  own = true,
): FriendEdge | null => {
  const otherRow = row.user_a_id === viewerId ? row.user_b : row.user_a;
  if (!otherRow) return null;
  if (row.status === "declined" && row.requested_by !== viewerId) return null;

  return {
    status: relationFor(
      row.status === "declined" ? "pending" : row.status,
      row.requested_by,
      viewerId,
    ),
    user: toFriendUser(otherRow, Date.now(), own && row.status === "accepted"),
    createdAt: row.created_at,
  };
};

const TASTE_MATCHES_SHOWN = 12;
const GAME_FANS_SHOWN = 8;
const SHARED_PLAYERS_SHOWN = 6;
const NEW_MEMBERS_SHOWN = 6;
/** One across the top and four rows of three. */
const PEOPLE_SHOWN = 13;
const ACTIVE_SHOWN = 6;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export const createFriendsService = (
  repo: FriendsRepository,
  profiles: ProfilesRepository,
  notifications: NotificationsRepository,
  gate: ProfileGate,
  games: Pick<GamesRepository, "findByIds">,
  blocks: BlocksRepository,
  /** Works out whether a picture is dark or pale, for next time. */
  readTones: (games: GameRow[]) => void = () => {},
) => {
  const artworkFor = createArtworkLookup(games);

  /** The recipient's own say over who may send them a request. */
  const assertTakesRequestsFrom = async (
    target: ProfileRow,
    callerId: string,
  ): Promise<void> => {
    const from = target.friend_requests_from ?? "everyone";
    if (
      from === "nobody" ||
      (from === "friends_of_friends" &&
        !(await repo.hasMutualFriend(callerId, target.id)))
    ) {
      throw new AppError(
        403,
        "requests_closed",
        "They’re not taking friend requests from you",
      );
    }
  };
  /** The database functions these rows come from don't say who hides being
   *  online, so it's asked for the page at once. */
  const withPresence = async <T extends FriendProfileRow>(
    rows: T[],
  ): Promise<T[]> => {
    const hiding = await profiles.hidingOnline(rows.map((r) => r.id));
    return rows.map((r) => ({ ...r, hide_online: hiding.has(r.id) }));
  };

  /** Opt-in, so signed out and unknown both mean no. */
  const canSeeExplicit = async (viewerId?: string): Promise<boolean> =>
    viewerId
      ? ((await profiles.findById(viewerId))?.show_sexual_content ?? false)
      : false;

  return {
    async listForUser(
      userId: string,
      status?: FriendRelation,
      /** Off for someone else's list, whose friends aren't the viewer's. */
      own = true,
    ): Promise<FriendEdge[]> {
      const rows = await repo.listForUser(userId);
      const edges = rows
        .map((row) => toEdge(row, userId, own))
        .filter((e): e is FriendEdge => e !== null);

      return status ? edges.filter((e) => e.status === status) : edges;
    },

    async listForUsername(
      username: string,
      viewerId: string | undefined,
      status?: FriendRelation,
    ): Promise<FriendEdge[]> {
      const profile = await gate(username, viewerId);
      const own = viewerId === profile.id;
      const edges = await this.listForUser(profile.id, status, own);
      if (own) return edges;
      const hidden = viewerId
        ? await blocks.hiddenFrom(viewerId)
        : new Set<string>();
      // Who asked whom is between the two of them.
      return edges.filter(
        (e) => e.status === "friend" && !hidden.has(e.user.id),
      );
    },

    /** What the people you follow have been logging, newest first. */
    async activityFor(
      viewerId: string,
      pagination: Pagination,
    ): Promise<Paginated<FriendActivity>> {
      const { from, to } = toRange(pagination);
      const { rows, total } = await repo.activityFor(
        viewerId,
        from,
        to,
        await canSeeExplicit(viewerId),
      );
      const art = await artworkFor(rows.map((row) => row.game_id));

      return paginate(
        rows.map((row) => ({
          logId: row.log_id,
          actor: {
            id: row.user_id,
            username: row.actor_username,
            avatarUrl: row.actor_avatar_url,
            accent: toAccent(row.actor_accent),
            bio: "",
            // The view leaves the time out for a friend who hides it.
            online: isOnline(row.actor_last_seen_at),
          },
          game: {
            id: row.game_id,
            title: row.game_title,
            coverUrl: row.game_cover_url,
            artworkUrl: art.get(row.game_id) ?? null,
          },
          status: row.status,
          playedStatus: row.played_status,
          rating: row.rating === null ? null : Number(row.rating),
          system: row.system_slug ?? null,
          hoursPlayed:
            row.hours_played === null ? null : Number(row.hours_played),
          at: row.updated_at,
        })),
        pagination,
        total,
      );
    },

    async tasteMatches(callerId: string): Promise<TasteMatch[]> {
      const [rows, hidden] = await Promise.all([
        repo.tasteMatches(callerId, TASTE_MATCHES_SHOWN),
        blocks.hiddenFrom(callerId),
      ]);
      return (await withPresence(rows))
        .filter((row) => !hidden.has(row.id))
        .map((row) => ({
          user: toFriendUser(row),
          shared: row.shared,
          agreement: row.agreement,
        }));
    },

    async sharedPlayers(callerId: string): Promise<SharedPlayer[]> {
      const hidden = await blocks.hiddenFrom(callerId);
      const rows = (
        await withPresence(
          await repo.sharedPlayers(callerId, SHARED_PLAYERS_SHOWN),
        )
      ).filter((row) => !hidden.has(row.id));
      const byId = new Map(
        (
          await games.findByIds([...new Set(rows.flatMap((r) => r.game_ids))])
        ).map((g) => [g.id, g]),
      );
      return rows.map((row) => ({
        user: toFriendUser(row),
        shared: row.shared,
        games: row.game_ids.flatMap((id) => {
          const game = byId.get(id);
          return game
            ? [
                {
                  id: game.id,
                  title: game.title,
                  coverUrl: game.box_art_url ?? game.cover_url,
                },
              ]
            : [];
        }),
      }));
    },

    /** The People page in one answer. */
    async peopleLikeYou(callerId: string): Promise<PeopleLikeYou> {
      const [found, newMembers] = await Promise.all([
        repo.peopleLikeYou(callerId, PEOPLE_SHOWN),
        this.newMembers(callerId),
      ]);
      const [rows, gameRows] = await Promise.all([
        withPresence(found),
        games.findByIds([
          ...new Set(
            found.flatMap((r) =>
              r.art_game_id ? [...r.game_ids, r.art_game_id] : r.game_ids,
            ),
          ),
        ]),
      ]);
      const byId = new Map(gameRows.map((g) => [g.id, g]));
      /* Chosen by how close and on how many games; shown closest first, so
         nobody under the first has a higher figure. */
      rows.sort((a, b) => (b.agreement ?? -1) - (a.agreement ?? -1));
      const top = byId.get(rows[0]?.art_game_id ?? 0);
      if (top) readTones([top]);

      return {
        people: rows.map((row) => {
          const art = byId.get(row.art_game_id ?? 0);
          return {
            user: toFriendUser(row),
            shared: row.shared,
            agreement: row.agreement,
            games: row.game_ids.flatMap((id) => {
              const game = byId.get(id);
              return game
                ? [
                    {
                      id,
                      title: game.title,
                      coverUrl: game.box_art_url ?? game.cover_url,
                    },
                  ]
                : [];
            }),
            art: art
              ? {
                  id: art.id,
                  title: art.title,
                  coverUrl: art.box_art_url ?? art.cover_url,
                  artworkUrl: toGame(art).artworkUrl,
                  artTone: keptTone(art),
                }
              : null,
          };
        }),
        newMembers,
        ...(rows.some((r) => r.agreement !== null)
          ? {}
          : { active: await this.activeMembers(callerId, rows) }),
      };
    },

    /** Who does the most here, but for anyone the page names already. */
    async activeMembers(
      callerId: string,
      named: { id: string }[],
    ): Promise<ActiveMember[]> {
      const known = new Set(named.map((r) => r.id));
      const found = (
        await repo.activeMembers(callerId, ACTIVE_SHOWN + known.size)
      )
        .filter((row) => !known.has(row.id))
        .slice(0, ACTIVE_SHOWN);
      const [rows, gameRows] = await Promise.all([
        withPresence(found),
        games.findByIds([...new Set(found.flatMap((r) => r.game_ids))]),
      ]);
      const byId = new Map(gameRows.map((g) => [g.id, g]));
      return rows.map((row) => ({
        user: toFriendUser(row),
        level: levelFor(row.xp).level,
        games: row.game_ids.flatMap((id) => {
          const game = byId.get(id);
          return game
            ? [
                {
                  id,
                  title: game.title,
                  coverUrl: game.box_art_url ?? game.cover_url,
                },
              ]
            : [];
        }),
      }));
    },

    /** Who joined this week, leaving out the caller, their friends, anyone
     *  blocked either way, and anyone whose profile they may not see. */
    async newMembers(callerId: string): Promise<NewMember[]> {
      const since = new Date(Date.now() - WEEK_MS).toISOString();
      const [rows, edges, hidden] = await Promise.all([
        // A few spare, for those the filters below leave out.
        profiles.joinedSince(since, NEW_MEMBERS_SHOWN * 4),
        repo.listForUser(callerId),
        blocks.hiddenFrom(callerId),
      ]);
      const known = new Set(
        edges.map((e) =>
          e.user_a_id === callerId ? e.user_b_id : e.user_a_id,
        ),
      );
      return rows
        .filter(
          (row) =>
            row.id !== callerId &&
            !known.has(row.id) &&
            !hidden.has(row.id) &&
            canSeeProfile(toProfileVisibility(row.profile_visibility), {
              isOwner: false,
              isFriend: false,
            }),
        )
        .slice(0, NEW_MEMBERS_SHOWN)
        .map((row) => ({
          user: toFriendUser(row),
          joinedAt: row.created_at,
        }));
    },

    async gameFans(gameId: number): Promise<GameFan[]> {
      const rows = await withPresence(
        await repo.gameFans(gameId, GAME_FANS_SHOWN),
      );
      return rows.map((row) => ({
        user: toFriendUser(row),
        rating: Number(row.rating),
      }));
    },

    /** The requester is always the authenticated caller, never a supplied id. */
    async sendRequest(callerId: string, targetId: string): Promise<FriendEdge> {
      if (callerId === targetId) {
        throw new AppError(
          422,
          "self_friend",
          "You cannot send yourself a friend request",
        );
      }

      const target = await profiles.findById(targetId);
      // A block reads as no such person, either way round.
      if (!target || (await blocks.between(callerId, targetId))) {
        throw AppError.notFound("Profile");
      }

      // guards against a double click creating a second pending relationship
      const existing = await repo.find(callerId, targetId);
      // Whoever declined a request may still send one of their own.
      const answeringDecline =
        existing?.status === "declined" && existing.requested_by === targetId;
      if (existing && !answeringDecline) {
        throw AppError.conflict(
          "already_exists",
          existing.status === "accepted"
            ? "You are already friends with this user"
            : "There is already a pending request with this user",
        );
      }

      if (!answeringDecline) await assertTakesRequestsFrom(target, callerId);

      const row = answeringDecline
        ? await repo.reopen(callerId, targetId)
        : await repo.create(callerId, targetId);
      await notifications.raise({
        userId: targetId,
        kind: "friend_request",
        actorId: callerId,
        dedupeKey: friendRequestKey(callerId),
      });

      const edge = toEdge(row, callerId);
      if (!edge) throw AppError.internal("Friendship did not persist");
      return edge;
    },

    async acceptRequest(
      callerId: string,
      otherId: string,
    ): Promise<FriendEdge> {
      const existing = await repo.find(callerId, otherId);
      if (!existing || existing.status !== "pending") {
        throw AppError.notFound("Friend request");
      }

      // only the recipient can accept
      if (existing.requested_by === callerId) {
        throw AppError.forbidden("You cannot accept your own request");
      }

      const row = await repo.accept(callerId, otherId);
      await notifications.markReadByKey(callerId, friendRequestKey(otherId));
      // The sender hears back; otherwise a request goes out into silence.
      await notifications.raise({
        userId: otherId,
        kind: "friend_accepted",
        actorId: callerId,
        dedupeKey: friendAcceptedKey(callerId),
      });

      const edge = toEdge(row, callerId);
      if (!edge) throw AppError.internal("Friendship did not persist");
      return edge;
    },

    /** Cancel, unfriend, or decline. A decline is kept, and the request
     *  still reads as sent to its sender, so they can't simply send it
     *  again; withdrawing a declined request changes nothing. */
    async removeRelationship(callerId: string, otherId: string): Promise<void> {
      const existing = await repo.find(callerId, otherId);
      if (!existing) throw AppError.notFound("Friendship");
      const sentByCaller = existing.requested_by === callerId;

      if (existing.status === "declined") {
        if (!sentByCaller) throw AppError.notFound("Friendship");
        return;
      }
      if (existing.status === "pending" && !sentByCaller) {
        await repo.decline(callerId, otherId);
      } else {
        await repo.remove(callerId, otherId);
      }

      /* Acting on a request reads its notification, wherever you acted from.
         Withdrawing one reads the other party's, which would otherwise wait
         unread for an answer there is no longer anything to give. Each is a
         no-op where there is no such notification. */
      await notifications.markReadByKey(callerId, friendRequestKey(otherId));
      if (existing.status === "pending" && sentByCaller) {
        await notifications.markReadByKey(otherId, friendRequestKey(callerId));
      }
    },

    async listBlocked(callerId: string): Promise<BlockedUser[]> {
      const rows = await blocks.listBy(callerId);
      return rows.flatMap((row) =>
        row.blocked
          ? [{ user: toFriendUser(row.blocked), blockedAt: row.created_at }]
          : [],
      );
    },

    /** Ends any friendship or request between them, and from then on
     *  neither can reach the other. */
    async block(callerId: string, targetId: string): Promise<void> {
      if (callerId === targetId) {
        throw new AppError(422, "self_block", "You can’t block yourself");
      }
      if (!(await profiles.findById(targetId))) {
        throw AppError.notFound("Profile");
      }
      await blocks.add(callerId, targetId);
      if (await repo.find(callerId, targetId)) {
        await repo.remove(callerId, targetId);
      }
      await notifications.markReadByKey(callerId, friendRequestKey(targetId));
      await notifications.markReadByKey(targetId, friendRequestKey(callerId));
    },

    async unblock(callerId: string, targetId: string): Promise<void> {
      await blocks.remove(callerId, targetId);
    },
  };
};

export type FriendsService = ReturnType<typeof createFriendsService>;
