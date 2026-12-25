import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import { saysNothingNew } from "./gameRow.js";
import type { GamesRepository } from "./games.repository.js";

/** As many as one request to IGDB brings back with room to spare. */
export const RECHECK_PER_DAY = 200;

/**
 * Reads again from IGDB the games coming out soon or just out, the stalest
 * first. A date there moves as it firms up ("2027", then "Q1 2027", then a
 * day), and nothing else asked again, so a game kept the 31 December it
 * was imported with long after IGDB knew better.
 *
 * Most say the same as last time, and those aren't written: the games table
 * is nearly the whole database, and every write leaves the old row behind.
 */
export const refreshUpcomingReleases = async (
  provider: Pick<GamesProvider, "getByIds">,
  repo: Pick<GamesRepository, "upcomingToRecheck" | "listByIgdbIds" | "upsertMany" | "markRechecked">,
): Promise<{ releases: number; changed: number }> => {
  const igdbIds = await repo.upcomingToRecheck(RECHECK_PER_DAY);
  if (igdbIds.length === 0) return { releases: 0, changed: 0 };
  const games = await provider.getByIds(igdbIds);
  const held = new Map(
    (await repo.listByIgdbIds(igdbIds, true)).map((row) => [row.igdb_id, row]),
  );
  const changed = games.filter((game) => {
    const row = held.get(game.externalId);
    return !row || !saysNothingNew(row, game);
  });
  await repo.upsertMany(changed);
  // All of them, one IGDB no longer has included, or it would be asked for
  // first every day.
  await repo.markRechecked(igdbIds);
  return { releases: games.length, changed: changed.length };
};
