import type { Db } from "../../config/supabase.js";
import type { GameRequestRow } from "../../types/database.types.js";

export interface GameRequestWithRequester extends GameRequestRow {
  requester: string | null;
}

export interface GameRequestsRepository {
  /** A second request for the same title while the first is open is the
   *  first one again. */
  create(row: {
    userId: string;
    title: string;
    note: string | null;
  }): Promise<GameRequestRow>;
  list(
    status: string,
    from: number,
    to: number,
  ): Promise<{ rows: GameRequestWithRequester[]; total: number }>;
  /** Open requests by title, folded to lower case. */
  openTitleCounts(): Promise<Map<string, number>>;
  /** Null when there's no such request still open. */
  resolve(id: number, status: string): Promise<GameRequestRow | null>;
}

const TABLE = "game_requests";

/** A title as the unique index compares it. */
export const foldTitle = (title: string): string => title.trim().toLowerCase();

const escapeLike = (value: string): string => value.replace(/[\\%_]/g, "\\$&");

export const createGameRequestsRepository = (
  db: Db,
): GameRequestsRepository => ({
  async create({ userId, title, note }) {
    const { data, error } = await db
      .from(TABLE)
      .insert({ user_id: userId, title, note })
      .select("*")
      .single();
    if (!error) return data as GameRequestRow;
    // unique_violation: one open request per person and title
    if ((error as { code?: string }).code !== "23505") throw error;

    const { data: open, error: findError } = await db
      .from(TABLE)
      .select("*")
      .eq("user_id", userId)
      .eq("status", "open")
      .ilike("title", escapeLike(title))
      .limit(1)
      .single();
    if (findError) throw findError;
    return open as GameRequestRow;
  },

  async list(status, from, to) {
    const { data, error, count } = await db
      .from(TABLE)
      .select("*, profiles(username)", { count: "exact" })
      .eq("status", status)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    const rows = (data ?? []) as unknown as (GameRequestRow & {
      profiles: { username: string } | null;
    })[];
    return {
      rows: rows.map(({ profiles, ...row }) => ({
        ...row,
        requester: profiles?.username ?? null,
      })),
      total: count ?? 0,
    };
  },

  async openTitleCounts() {
    const { data, error } = await db
      .from(TABLE)
      .select("title")
      .eq("status", "open")
      .limit(5000);
    if (error) throw error;
    const counts = new Map<string, number>();
    for (const { title } of (data ?? []) as { title: string }[]) {
      const key = foldTitle(title);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  },

  async resolve(id, status) {
    const { data, error } = await db
      .from(TABLE)
      .update({ status, resolved_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "open")
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return (data as GameRequestRow | null) ?? null;
  },
});
