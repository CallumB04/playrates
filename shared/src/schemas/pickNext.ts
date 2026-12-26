import { z } from "zod";
import { BooleanQuerySchema, listQuery } from "./common.js";

/**
 * Picking what to play next: the games to pick from, gathered from the
 * member's backlog and any of their own lists they choose. The pick itself
 * is made in the browser, so spinning again asks nothing more of the API.
 */

export const PickPoolQuerySchema = z
  .object({
    /** Off to pick from the chosen lists alone. */
    backlog: BooleanQuerySchema.optional(),
    lists: listQuery(z.coerce.number().int().positive()),
  })
  .strict();

export type PickSource =
  { kind: "backlog" } | { kind: "list"; id: number; name: string };

export interface PickCandidate {
  game: {
    id: number;
    slug: string;
    title: string;
    coverUrl: string | null;
    /** Wide art for behind the pick, the cover where there's none. */
    artworkUrl: string | null;
    releaseDate: string | null;
  };
  /** The most hype of its backlog logs, or null. */
  hype: number | null;
  /** The backlog log that moves to Playing, or null to start a new log. */
  backlogLogId: number | null;
  /** Each of its backlog logs, to narrow the backlog to some platforms.
   *  Missing from an API older than the filter. */
  backlogLogs?: { id: number; system: string | null; hype: number | null }[];
  /** The platforms it's out on, of the ones they log games on, for a game
   *  with no log to say. Missing from an API older than the lists' filter. */
  systems?: string[];
  /** The backlog first, then the lists in the order they were asked for. */
  sources: PickSource[];
}
