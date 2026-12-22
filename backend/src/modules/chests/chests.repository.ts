import type { Db } from "../../config/supabase.js";

export interface ChestRow {
  day: string;
  step: number;
  tokens: number;
}

export interface ChestsRepository {
  /** The most recent chest opened, if any. */
  last(userId: string): Promise<ChestRow | null>;
  /** Opens the day's chest and pays it, or hands back the one already
   *  opened that day, unpaid again. */
  open(userId: string, chest: ChestRow): Promise<ChestRow & { fresh: boolean }>;
}

export const createChestsRepository = (db: Db): ChestsRepository => ({
  async last(userId) {
    const { data, error } = await db
      .from("daily_chests")
      .select("day, step, tokens")
      .eq("user_id", userId)
      .order("day", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as ChestRow | null) ?? null;
  },

  async open(userId, chest) {
    const { data, error } = await db
      .rpc("open_daily_chest", {
        p_user: userId,
        p_day: chest.day,
        p_step: chest.step,
        p_tokens: chest.tokens,
      })
      .single();
    if (error) throw error;
    return data as ChestRow & { fresh: boolean };
  },
});
