import type {
  AdminOnboarding,
  AdminOnboardingResult,
  JoinStep,
  OnboardingAim,
  OnboardingStage,
  WelcomeAction,
  WelcomeEvent,
  WelcomeEventStep,
} from "@playrates/shared";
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
  aim: OnboardingAim | null;
  first_aim: OnboardingAim | null;
  aim_at: string | null;
  events: {
    step: WelcomeEventStep;
    action: WelcomeAction;
    detail: "steam" | "sheet" | null;
    at: string;
  }[];
  errors: { message: string; path: string; at: string }[];
}

/** What admin_onboarding returns. */
export interface AdminOnboardingRow extends Pick<
  AdminOnboarding,
  "since" | "changed" | "genres" | "imports" | "devices"
> {
  typical_seconds: number | null;
  results: {
    answer: AdminOnboardingResult["answer"];
    joined: number;
    finished: number;
    day_due: number;
    day_games: number;
    day_three: number;
    week_due: number;
    back_week: number;
    month_due: number;
    back_month: number;
  }[];
  journeys: Partial<
    Record<
      "everyone" | OnboardingAim,
      {
        step: OnboardingStage;
        passed: number;
        skipped: number;
        nothing_to_ask: number;
      }[]
    >
  >;
}

export interface WelcomeRepository {
  record(userId: string, event: WelcomeEvent): Promise<void>;
  /** What the people who joined between two days, both inclusive, made of
   *  the new onboarding. */
  onboarding(from: string, to: string): Promise<AdminOnboardingRow>;
  /** How far the ones who had the old welcome got. */
  progress(from: string, to: string): Promise<AdminWelcomeRow>;
  /** Null for someone who joined before steps were kept. */
  path(userId: string): Promise<AdminWelcomePathRow | null>;
}

export const createWelcomeRepository = (db: Db): WelcomeRepository => ({
  async record(user_id, { step, action, detail }) {
    const { error } = await db
      .from("welcome_events")
      .insert({ user_id, step, action, detail: detail ?? null });
    if (error) throw error;
  },

  async onboarding(from, to) {
    const { data, error } = await db.rpc("admin_onboarding", {
      p_from: from,
      p_to: to,
    });
    if (error) throw error;
    return data as unknown as AdminOnboardingRow;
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
