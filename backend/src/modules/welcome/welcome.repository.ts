import type { WelcomeAction, WelcomeStep, JoinStep } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";

/** What admin_welcome returns. */
export interface AdminWelcomeRow {
  since: string | null;
  joined: number;
  imported: number;
  logged: number;
  logged_early: number;
  steps: {
    step: JoinStep;
    reached: number;
    skipped: number;
    stopped: number;
    passed: number;
    passed_skipping: number;
    nothing_to_ask: number;
    by_import: number;
  }[];
  stuck: {
    id: string;
    username: string;
    avatar_url: string | null;
    accent: string;
    step: JoinStep;
    joined_at: string;
  }[];
}

/** What admin_welcome_path returns. */
export interface AdminWelcomePathRow {
  joined_at: string;
  confirmed_at: string | null;
  username_at: string | null;
  finished_at: string | null;
  first_log_at: string | null;
  events: { step: WelcomeStep; action: WelcomeAction; at: string }[];
  errors: { message: string; path: string; at: string }[];
}

export interface WelcomeRepository {
  record(
    userId: string,
    step: WelcomeStep,
    action: WelcomeAction,
  ): Promise<void>;
  /** How far the people who joined between two days got, both inclusive. */
  progress(from: string, to: string): Promise<AdminWelcomeRow>;
  /** Null for someone who joined before steps were kept. */
  path(userId: string): Promise<AdminWelcomePathRow | null>;
}

export const createWelcomeRepository = (db: Db): WelcomeRepository => ({
  async record(user_id, step, action) {
    const { error } = await db
      .from("welcome_events")
      .insert({ user_id, step, action });
    if (error) throw error;
  },

  async progress(from, to) {
    const { data, error } = await db.rpc("admin_welcome", {
      p_from: from,
      p_to: to,
    });
    if (error) throw error;
    return data as unknown as AdminWelcomeRow;
  },

  async path(userId) {
    const { data, error } = await db.rpc("admin_welcome_path", {
      p_user: userId,
    });
    if (error) throw error;
    return data as unknown as AdminWelcomePathRow | null;
  },
});
