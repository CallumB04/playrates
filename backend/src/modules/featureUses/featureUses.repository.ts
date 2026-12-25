import type { Db } from "../../config/supabase.js";

/** What the API alone sees happen, for the admin's activity log. */
export interface FeatureUseEvent {
  userId: string;
  kind: "wrapped_opened" | "pick_used" | "import_finished";
  subjectId?: string;
  data?: Record<string, unknown>;
}

export interface FeatureUsesRepository {
  /** The same again within an hour is one use. */
  record(event: FeatureUseEvent): Promise<void>;
}

export const createFeatureUsesRepository = (db: Db): FeatureUsesRepository => ({
  async record({ userId, kind, subjectId, data }) {
    const { error } = await db.rpc("record_activity_once", {
      p_actor: userId,
      p_kind: kind,
      p_subject: subjectId ?? null,
      p_data: data ?? {},
      p_window: "1 hour",
    });
    if (error) throw error;
  },
});
