import type { FriendUser } from "@playrates/shared";
import {
  hidesOnline,
  isOnline,
  toAccent,
} from "../profiles/profiles.mapper.js";
import type { FriendProfileRow } from "./friends.repository.js";

/** The slice of a profile that travels alongside somebody else's record — a
 *  friend edge, or the actor on a notification. */
export const toFriendUser = (
  row: FriendProfileRow,
  now = Date.now(),
  /** Whether whoever's asking is their friend, who may see more. */
  toFriend = false,
): FriendUser => ({
  id: row.id,
  username: row.username,
  avatarUrl: row.avatar_url,
  accent: toAccent(row.accent),
  bio: row.bio,
  online: !hidesOnline(row, toFriend) && isOnline(row.last_seen_at, now),
});
