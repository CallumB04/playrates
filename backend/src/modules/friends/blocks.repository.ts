import type { Db } from "../../config/supabase.js";
import type { FriendProfileRow } from "./friends.repository.js";

export interface BlockedProfileRow {
  created_at: string;
  blocked: FriendProfileRow | null;
}

export interface BlocksRepository {
  /** Who this member has blocked, most recent first. */
  listBy(blockerId: string): Promise<BlockedProfileRow[]>;
  add(blockerId: string, blockedId: string): Promise<void>;
  remove(blockerId: string, blockedId: string): Promise<void>;
  /** Whether this one has blocked that one. */
  has(blockerId: string, blockedId: string): Promise<boolean>;
  /** Whether either has blocked the other. */
  between(x: string, y: string): Promise<boolean>;
  /** Everyone this member has blocked or been blocked by. */
  hiddenFrom(userId: string): Promise<Set<string>>;
}

export const createBlocksRepository = (db: Db): BlocksRepository => ({
  async listBy(blockerId) {
    const { data, error } = await db
      .from("blocks")
      .select(
        "created_at, blocked:profiles!blocks_blocked_id_fkey(id, username, avatar_url, accent, bio, last_seen_at, hide_online)",
      )
      .eq("blocker_id", blockerId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as BlockedProfileRow[];
  },

  async add(blockerId, blockedId) {
    const { error } = await db
      .from("blocks")
      .upsert(
        { blocker_id: blockerId, blocked_id: blockedId },
        { onConflict: "blocker_id,blocked_id", ignoreDuplicates: true },
      );
    if (error) throw error;
  },

  async remove(blockerId, blockedId) {
    const { error } = await db
      .from("blocks")
      .delete()
      .eq("blocker_id", blockerId)
      .eq("blocked_id", blockedId);
    if (error) throw error;
  },

  async has(blockerId, blockedId) {
    const { count, error } = await db
      .from("blocks")
      .select("blocker_id", { count: "exact", head: true })
      .eq("blocker_id", blockerId)
      .eq("blocked_id", blockedId);
    if (error) throw error;
    return (count ?? 0) > 0;
  },

  async between(x, y) {
    const { count, error } = await db
      .from("blocks")
      .select("blocker_id", { count: "exact", head: true })
      .or(
        `and(blocker_id.eq.${x},blocked_id.eq.${y}),and(blocker_id.eq.${y},blocked_id.eq.${x})`,
      );
    if (error) throw error;
    return (count ?? 0) > 0;
  },

  async hiddenFrom(userId) {
    const { data, error } = await db
      .from("blocks")
      .select("blocker_id, blocked_id")
      .or(`blocker_id.eq.${userId},blocked_id.eq.${userId}`);
    if (error) throw error;
    return new Set(
      ((data ?? []) as { blocker_id: string; blocked_id: string }[]).map((r) =>
        r.blocker_id === userId ? r.blocked_id : r.blocker_id,
      ),
    );
  },
});
