import type {
  Onboarding,
  OnboardingGameKind,
  OnboardingGenre,
  OnboardingList,
  UpdateOnboardingInput,
} from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import type { FirstStepsRow } from "../../types/database.types.js";

export interface OnboardingRepository {
  /** Null for someone who hasn't started. */
  find(userId: string): Promise<Onboarding | null>;
  save(userId: string, input: UpdateOnboardingInput): Promise<Onboarding>;
  /** A page of the games prepared for a step, best first. */
  games(
    list: OnboardingList,
    genres: OnboardingGenre[],
    from: number,
    limit: number,
  ): Promise<{ gameId: number; kind: OnboardingGameKind }[]>;
  /** Prepares the lists again, returning how many games are on them. */
  refreshGames(): Promise<number>;
  /** The games they've logged, latest first. */
  loggedGameIds(userId: string, limit: number): Promise<number[]>;
  /** Everyone in their first four weeks with room for a nudge today. */
  firstSteps(now: string): Promise<FirstStepsRow[]>;
}

const toOnboarding = (row: Record<string, unknown>): Onboarding => ({
  aim: row.aim as Onboarding["aim"],
  step: row.step as Onboarding["step"],
  genres: row.genres as Onboarding["genres"],
});

export const createOnboardingRepository = (db: Db): OnboardingRepository => ({
  async find(userId) {
    const { data, error } = await db
      .from("onboardings")
      .select("aim, step, genres")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return data && toOnboarding(data);
  },

  async save(userId, { aim, step, genres, device }) {
    const { data, error } = await db
      .rpc("save_onboarding", {
        p_user: userId,
        p_aim: aim ?? null,
        p_step: step ?? null,
        p_genres: genres ?? null,
        p_device: device ?? null,
      })
      .single();
    if (error) throw error;
    return toOnboarding(data as Record<string, unknown>);
  },

  async games(list, genres, from, limit) {
    const { data, error } = await db.rpc("welcome_list", {
      p_list: list,
      p_genres: genres,
      p_limit: limit,
      p_offset: from,
    });
    if (error) throw error;
    return ((data ?? []) as { game_id: number; kind: string }[]).map((r) => ({
      gameId: Number(r.game_id),
      kind: r.kind as OnboardingGameKind,
    }));
  },

  async refreshGames() {
    const { data, error } = await db.rpc("refresh_welcome_games");
    if (error) throw error;
    return Number(data ?? 0);
  },

  async loggedGameIds(userId, limit) {
    const { data, error } = await db
      .from("game_logs")
      .select("game_id")
      .eq("user_id", userId)
      .order("id", { ascending: false })
      .limit(limit);
    if (error) throw error;
    const ids = ((data ?? []) as { game_id: number }[]).map((r) => r.game_id);
    return [...new Set(ids)];
  },

  async firstSteps(now) {
    const { data, error } = await db.rpc("first_steps_members", { p_now: now });
    if (error) throw error;
    const id = (value: number | null) =>
      value === null ? null : Number(value);
    return ((data ?? []) as FirstStepsRow[]).map((row) => ({
      ...row,
      rate_id: id(row.rate_id),
      wish_id: id(row.wish_id),
    }));
  },
});
