import type { GiveawayPrize } from "@playrates/shared";
import type { Db } from "../../../config/supabase.js";

export interface GiveawayRow {
  event_id: number;
  draw_prize: number;
  invite_prize: number;
  goal: number;
}

export interface GiveawayEntryRow {
  user_id: string;
  tickets: number;
  friends: number;
  last_friend_at: string | null;
  excluded: boolean;
}

export interface GiveawayTotalsRow {
  entrants: number;
  tickets: number;
  members: number;
}

export interface GiveawayBoardEntry {
  user_id: string;
  friends: number;
  tickets: number;
  rank: number;
}

export interface GiveawayStandingRow {
  tickets: number;
  friends: number;
  rank: number | null;
  excluded: boolean;
}

export interface GiveawayWinnerRow {
  id: number;
  event_id: number;
  prize: GiveawayPrize;
  user_id: string | null;
  tickets: number;
  friends: number;
  entrants: number;
  total_tickets: number;
  named: boolean;
  drawn_at: string;
  replaced_at: string | null;
}

/** A giveaway's own tables, beside the event it belongs to. Tickets are
 *  counted by the database from who has joined, never kept. */
export interface GiveawayRepository {
  giveaways(eventIds: number[]): Promise<GiveawayRow[]>;
  save(giveaway: GiveawayRow): Promise<void>;

  entries(eventId: number): Promise<GiveawayEntryRow[]>;
  totals(eventId: number): Promise<GiveawayTotalsRow>;
  board(eventId: number, limit: number): Promise<GiveawayBoardEntry[]>;
  /** Null for someone without a ticket: no confirmed email, or banned. */
  standing(
    eventId: number,
    userId: string,
  ): Promise<GiveawayStandingRow | null>;

  excluded(eventId: number): Promise<string[]>;
  exclude(eventId: number, userIds: string[]): Promise<void>;
  include(eventId: number, userId: string): Promise<void>;

  /** Everyone drawn, those replaced included, the latest first. */
  winners(eventIds: number[]): Promise<GiveawayWinnerRow[]>;
  /** Once it's over, and once only: whether this call drew it. */
  draw(eventId: number): Promise<boolean>;
  redraw(eventId: number, prize: GiveawayPrize): Promise<void>;
  setNamed(id: number, named: boolean): Promise<void>;

  /** When each thing was said, by stage. */
  sends(eventId: number): Promise<{ stage: string; sent_at: string }[]>;
  /** Taken before it's said, so two runs say it once. */
  claimSend(eventId: number, stage: string): Promise<boolean>;
  releaseSend(eventId: number, stage: string): Promise<void>;
}

const UNIQUE_VIOLATION = "23505";

export const createGiveawayRepository = (db: Db): GiveawayRepository => {
  const many = async <T>(
    query: PromiseLike<{ data: unknown; error: unknown }>,
  ): Promise<T[]> => {
    const { data, error } = await query;
    if (error) throw error;
    return (data as T[] | null) ?? [];
  };
  const run = async (query: PromiseLike<{ error: unknown }>) => {
    const { error } = await query;
    if (error) throw error;
  };

  return {
    giveaways(eventIds) {
      if (eventIds.length === 0) return Promise.resolve([]);
      return many(
        db
          .from("giveaways")
          .select("event_id, draw_prize, invite_prize, goal")
          .in("event_id", eventIds),
      );
    },

    save(giveaway) {
      return run(db.from("giveaways").upsert(giveaway));
    },

    async entries(eventId) {
      const rows: GiveawayEntryRow[] = [];
      // PostgREST answers a thousand at a time.
      for (let from = 0; ; from += 1000) {
        const page = await many<GiveawayEntryRow>(
          db
            .rpc("giveaway_entries", { p_event: eventId })
            .order("user_id")
            .range(from, from + 999),
        );
        rows.push(...page);
        if (page.length < 1000) return rows;
      }
    },

    async totals(eventId) {
      const [row] = await many<GiveawayTotalsRow>(
        db.rpc("giveaway_totals", { p_event: eventId }),
      );
      return row ?? { entrants: 0, tickets: 0, members: 0 };
    },

    board(eventId, limit) {
      return many(
        db.rpc("giveaway_board", { p_event: eventId, p_limit: limit }),
      );
    },

    async standing(eventId, userId) {
      const [row] = await many<GiveawayStandingRow>(
        db.rpc("giveaway_standing", { p_event: eventId, p_user: userId }),
      );
      return row ?? null;
    },

    async excluded(eventId) {
      const rows = await many<{ user_id: string }>(
        db
          .from("giveaway_exclusions")
          .select("user_id")
          .eq("event_id", eventId)
          .order("created_at"),
      );
      return rows.map((row) => row.user_id);
    },

    async exclude(eventId, userIds) {
      if (userIds.length === 0) return;
      await run(
        db.from("giveaway_exclusions").upsert(
          userIds.map((user_id) => ({ event_id: eventId, user_id })),
          { ignoreDuplicates: true },
        ),
      );
    },

    include(eventId, userId) {
      return run(
        db
          .from("giveaway_exclusions")
          .delete()
          .eq("event_id", eventId)
          .eq("user_id", userId),
      );
    },

    winners(eventIds) {
      if (eventIds.length === 0) return Promise.resolve([]);
      return many(
        db
          .from("giveaway_winners")
          .select("*")
          .in("event_id", eventIds)
          .order("id", { ascending: false }),
      );
    },

    async draw(eventId) {
      const { data, error } = await db.rpc("draw_giveaway", {
        p_event: eventId,
      });
      if (error) throw error;
      return data === true;
    },

    redraw(eventId, prize) {
      return run(
        db.rpc("redraw_giveaway", { p_event: eventId, p_prize: prize }),
      );
    },

    setNamed(id, named) {
      return run(db.from("giveaway_winners").update({ named }).eq("id", id));
    },

    sends(eventId) {
      return many(
        db
          .from("giveaway_sends")
          .select("stage, sent_at")
          .eq("event_id", eventId),
      );
    },

    async claimSend(eventId, stage) {
      const { error } = await db
        .from("giveaway_sends")
        .insert({ event_id: eventId, stage });
      if (!error) return true;
      if (error.code === UNIQUE_VIOLATION) return false;
      throw error;
    },

    releaseSend(eventId, stage) {
      return run(
        db
          .from("giveaway_sends")
          .delete()
          .eq("event_id", eventId)
          .eq("stage", stage),
      );
    },
  };
};
