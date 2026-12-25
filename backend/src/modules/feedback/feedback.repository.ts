import type { AdminFeedbackQuery, FeedbackSummary } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import { toRange } from "../../lib/pagination.js";
import type { FeedbackRow } from "../../types/database.types.js";

/** A row with who sent it, whose account it goes with. */
export type FeedbackWithSender = FeedbackRow & {
  profiles: { username: string; avatar_url: string | null; accent: string };
};

export interface FeedbackRepository {
  create(
    row: Pick<FeedbackRow, "user_id" | "rating" | "kind" | "message" | "page">,
  ): Promise<void>;
  /** How many a member has sent since a moment. */
  countSince(userId: string, since: string): Promise<number>;
  list(
    query: AdminFeedbackQuery,
  ): Promise<{ rows: FeedbackWithSender[]; total: number }>;
  /** False when there is no such row. */
  setRead(id: number, readAt: string | null): Promise<boolean>;
  unreadCount(): Promise<number>;
  summary(): Promise<FeedbackSummary>;
  /** Members who have used the site enough to be asked, and haven't been. */
  toAsk(now: string): Promise<string[]>;
  /** Remembers they were asked, for good. */
  markAsked(userIds: string[]): Promise<void>;
}

export const createFeedbackRepository = (db: Db): FeedbackRepository => ({
  async create(row) {
    const { error } = await db.from("feedback").insert(row);
    if (error) throw error;
  },

  async countSince(userId, since) {
    const { count, error } = await db
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if (error) throw error;
    return count ?? 0;
  },

  async list(query) {
    const { from, to } = toRange(query);
    let q = db
      .from("feedback")
      .select("*, profiles!inner(username, avatar_url, accent)", {
        count: "exact",
      });
    if (query.show === "unread") q = q.is("read_at", null);
    if (query.show === "read") q = q.not("read_at", "is", null);
    if (query.kind) q = q.eq("kind", query.kind);
    const { data, error, count } = await q
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    return {
      rows: (data ?? []) as unknown as FeedbackWithSender[],
      total: count ?? 0,
    };
  },

  async setRead(id, readAt) {
    const { data, error } = await db
      .from("feedback")
      .update({ read_at: readAt })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    return (data ?? []).length > 0;
  },

  async unreadCount() {
    const { count, error } = await db
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .is("read_at", null);
    if (error) throw error;
    return count ?? 0;
  },

  async summary() {
    const { data, error } = await db.rpc("feedback_summary");
    if (error) throw error;
    return data as unknown as FeedbackSummary;
  },

  async toAsk(now) {
    const { data, error } = await db.rpc("feedback_ask_members", {
      p_now: now,
    });
    if (error) throw error;
    return (data ?? []) as string[];
  },

  async markAsked(userIds) {
    const { error } = await db.from("feedback_asks").upsert(
      userIds.map((user_id) => ({ user_id })),
      { onConflict: "user_id", ignoreDuplicates: true },
    );
    if (error) throw error;
  },
});
