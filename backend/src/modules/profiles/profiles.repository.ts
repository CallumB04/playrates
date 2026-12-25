import type { Db } from "../../config/supabase.js";
import { likeTerm } from "../../lib/likeTerm.js";
import type { ProfileRow } from "../../types/database.types.js";

/** Swap in an in-memory implementation and the whole HTTP stack runs with no
 *  database. */
export interface ProfilesRepository {
  findById(id: string): Promise<ProfileRow | null>;
  findByUsername(username: string): Promise<ProfileRow | null>;
  search(
    query: string | undefined,
    from: number,
    to: number,
  ): Promise<{ rows: ProfileRow[]; total: number }>;
  update(id: string, patch: Partial<ProfileRow>): Promise<ProfileRow>;
  usernameExists(username: string, excludingId?: string): Promise<boolean>;
  touchLastSeen(id: string): Promise<void>;
  /** Clears what the logs hold about a closed account. The profile's delete
   *  trigger does this too; calling it after sweeps up anything a cascade
   *  wrote once the trigger had run. */
  eraseTraces(id: string): Promise<void>;
  count(): Promise<number>;
  /** Who finished joining since then, newest first. */
  joinedSince(since: string, limit: number): Promise<ProfileRow[]>;
  /** Which of these have chosen not to show when they're online. */
  hidingOnline(ids: string[]): Promise<Set<string>>;
  /** What these people are called, for rows that name them without an id. */
  usernamesOf(ids: string[]): Promise<Set<string>>;
}

export const createProfilesRepository = (db: Db): ProfilesRepository => ({
  async eraseTraces(id) {
    const { error } = await db.rpc("erase_account_traces", { p_id: id });
    if (error) throw error;
  },

  async joinedSince(since, limit) {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .gte("created_at", since)
      .not("onboarded_at", "is", null)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data ?? []) as ProfileRow[];
  },

  async hidingOnline(ids) {
    if (ids.length === 0) return new Set();
    const { data, error } = await db
      .from("profiles")
      .select("id")
      .in("id", [...new Set(ids)])
      .eq("hide_online", true);
    if (error) throw error;
    return new Set(((data ?? []) as { id: string }[]).map((r) => r.id));
  },

  async usernamesOf(ids) {
    const names = new Set<string>();
    // A batch at a time, so the ids stay inside a URL.
    for (let i = 0; i < ids.length; i += 150) {
      const { data, error } = await db
        .from("profiles")
        .select("username")
        .in("id", ids.slice(i, i + 150));
      if (error) throw error;
      for (const row of (data ?? []) as { username: string }[]) {
        names.add(row.username);
      }
    }
    return names;
  },

  async findById(id) {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return (data as ProfileRow | null) ?? null;
  },

  async findByUsername(username) {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .eq("username", username)
      .maybeSingle();
    if (error) throw error;
    return (data as ProfileRow | null) ?? null;
  },

  async search(query, from, to) {
    let builder = db
      .from("profiles")
      .select("*", { count: "exact" })
      .order("username");

    if (query) builder = builder.ilike("username", likeTerm(query));

    const { data, error, count } = await builder.range(from, to);
    if (error) throw error;
    return { rows: (data ?? []) as ProfileRow[], total: count ?? 0 };
  },

  async update(id, patch) {
    const { data, error } = await db
      .from("profiles")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw error;
    return data as ProfileRow;
  },

  async usernameExists(username, excludingId) {
    let builder = db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("username", username);
    if (excludingId) builder = builder.neq("id", excludingId);

    const { count, error } = await builder;
    if (error) throw error;
    return (count ?? 0) > 0;
  },

  async touchLastSeen(id) {
    // Marks today in user_active_days too, which the active-user charts read.
    const { error } = await db.rpc("touch_last_seen", { p_user_id: id });
    if (error) throw error;
  },

  async count() {
    const { count, error } = await db
      .from("profiles")
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    return count ?? 0;
  },
});
