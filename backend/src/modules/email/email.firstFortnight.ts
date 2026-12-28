import type { FirstFortnightRow } from "../../types/database.types.js";
import type { FortnightThing } from "./email.templates.js";

/** How many of these go out a day, of the emails the site allows itself.
 *  The rest wait for tomorrow. */
export const FIRST_FORTNIGHT_PER_DAY = 30;

/** Enough on the shelves by day 3 to have something to follow up. */
const A_FEW_GAMES = 3;
/** Past this, someone logging games doesn't need asking to log more. */
const PLENTY = 10;

/** A game to name, before its title and cover are looked up. */
export type FortnightPick =
  | Exclude<FortnightThing, { game: unknown }>
  | { kind: "wishlist" | "suggestion"; gameId: number };

/** What they came to do. */
const thingFor = (row: FirstFortnightRow): FortnightPick | null => {
  switch (row.aim) {
    case "played":
    case "around":
      return row.unrated > 0
        ? { kind: "rate", games: row.unrated }
        : { kind: "log" };
    case "backlog":
      return row.backlog > 0
        ? { kind: "spin", games: row.backlog }
        : { kind: "backlog" };
    case "new": {
      if (row.wishlist_game !== null)
        return { kind: "wishlist", gameId: row.wishlist_game };
      return row.suggested_game === null
        ? null
        : { kind: "suggestion", gameId: row.suggested_game };
    }
    default:
      return { kind: "question" };
  }
};

/** Whether they've already done what they came for. */
const settled = (row: FirstFortnightRow): boolean =>
  row.aim === "played" || row.aim === "around"
    ? row.unrated === 0 && row.games >= PLENTY
    : row.aim === "backlog" && row.backlog > 0 && row.playing > 0;

/** The email due to someone, or null when they don't need it. */
export const fortnightPick = (row: FirstFortnightRow): FortnightPick | null => {
  switch (row.stage) {
    case "day_1":
      if (row.finished) return null;
      return row.aim ? { kind: "carry_on" } : { kind: "question" };
    case "day_3":
      return row.games < A_FEW_GAMES || settled(row) ? null : thingFor(row);
    case "day_7":
      return row.seen_since ? null : thingFor(row);
    case "day_14":
      return row.seen_lately ? null : thingFor(row);
  }
};
