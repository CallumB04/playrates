import type { Db } from "../../config/supabase.js";
import { allPages } from "../../lib/allPages.js";
import {
  toSiteWrapped,
  toWrappedFigures,
  type SiteWrapped,
  type SiteWrappedRow,
  type WrappedFigures,
  type WrappedRow,
} from "./wrapped.mapper.js";

export interface WrappedRepository {
  /** A member's year: the games started or finished in it and, with too few
   *  of those for a Wrapped, the undated ones logged in it; adult games only
   *  when asked. */
  forYear(
    userId: string,
    year: number,
    includeSexual: boolean,
  ): Promise<WrappedFigures>;
  /** Members seen since `since` with at least `minGames` games in the
   *  year, counted as forYear counts them for each member's own eyes. */
  readyMembers(
    year: number,
    since: string,
    minGames: number,
  ): Promise<string[]>;
  /** Whether its owner has let others see the year's. */
  isShared(userId: string, year: number): Promise<boolean>;
  setShared(userId: string, year: number, shared: boolean): Promise<void>;
  /** Who has opened their own for the year, not someone else's. */
  openedOwn(year: number): Promise<string[]>;
  /** Everyone's year together, adult games left out: for the email. */
  siteYear(year: number): Promise<SiteWrapped>;
}

export const createWrappedRepository = (db: Db): WrappedRepository => ({
  async forYear(userId, year, includeSexual) {
    const { data, error } = await db.rpc("user_wrapped", {
      p_user: userId,
      p_year: year,
      p_include_sexual: includeSexual,
    });
    if (error) throw error;
    return toWrappedFigures(data as unknown as WrappedRow);
  },

  async isShared(userId, year) {
    const { count, error } = await db
      .from("wrapped_shares")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("year", year);
    if (error) throw error;
    return (count ?? 0) > 0;
  },

  async setShared(user_id, year, shared) {
    const { error } = shared
      ? await db
          .from("wrapped_shares")
          .upsert({ user_id, year }, { ignoreDuplicates: true })
      : await db
          .from("wrapped_shares")
          .delete()
          .eq("user_id", user_id)
          .eq("year", year);
    if (error) throw error;
  },

  async openedOwn(year) {
    const rows = await allPages(async (from, to) => {
      const { data, error } = await db
        .rpc("wrapped_opened_own", { p_year: year })
        .order("user_id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as { user_id: string }[];
    });
    return rows.map((r) => r.user_id);
  },

  async readyMembers(year, since, minGames) {
    const rows = await allPages(async (from, to) => {
      const { data, error } = await db
        .rpc("wrapped_ready_members", {
          p_year: year,
          p_since: since,
          p_min_games: minGames,
        })
        .order("user_id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as { user_id: string }[];
    });
    return rows.map((r) => r.user_id);
  },

  async siteYear(year) {
    const { data, error } = await db.rpc("site_wrapped", { p_year: year });
    if (error) throw error;
    return toSiteWrapped(data as unknown as SiteWrappedRow);
  },
});
