import type { FollowUp } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import type {
  FollowUpFactsRow,
  LovedTooRow,
} from "../../types/database.types.js";

export interface FollowUpsRepository {
  /** Where someone stands with a game. Null when they haven't logged it. */
  facts(userId: string, gameId: number): Promise<FollowUpFactsRow | null>;
  /** Takes a game's one offer. False when it has had it. */
  claim(userId: string, gameId: number, kind: FollowUp): Promise<boolean>;
  /** Members on their second day, and how many love a game they do. Each is
   *  handed over once, ever. */
  claimLovedToo(now: string): Promise<LovedTooRow[]>;
}

const UNIQUE_VIOLATION = "23505";

export const createFollowUpsRepository = (db: Db): FollowUpsRepository => ({
  async facts(userId, gameId) {
    const { data, error } = await db.rpc("follow_up_facts", {
      p_user: userId,
      p_game: gameId,
    });
    if (error) throw error;
    const [row] = (data ?? []) as FollowUpFactsRow[];
    return row
      ? { ...row, rating: row.rating === null ? null : Number(row.rating) }
      : null;
  },

  async claim(userId, gameId, kind) {
    const { error } = await db
      .from("follow_ups")
      .insert({ user_id: userId, game_id: gameId, kind });
    if (!error) return true;
    if (error.code === UNIQUE_VIOLATION) return false;
    throw error;
  },

  async claimLovedToo(now) {
    const { data, error } = await db.rpc("claim_loved_too", { p_now: now });
    if (error) throw error;
    return ((data ?? []) as LovedTooRow[]).map((row) => ({
      ...row,
      game_id: Number(row.game_id),
    }));
  },
});
