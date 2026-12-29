import type { FollowUp } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import type {
  FollowUpFactsRow,
  GameNewsRow,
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
  /** Who has been waiting for a game that's out on this day. */
  gameNews(day: string): Promise<GameNewsRow[]>;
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
      ? {
          ...row,
          rating: row.rating === null ? null : Number(row.rating),
          friend_review_id:
            row.friend_review_id === null ? null : Number(row.friend_review_id),
        }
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

  async gameNews(day) {
    const { data, error } = await db.rpc("game_news_on", { p_day: day });
    if (error) throw error;
    return ((data ?? []) as GameNewsRow[]).map((row) => ({
      ...row,
      game_id: Number(row.game_id),
    }));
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
