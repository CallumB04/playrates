import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { GamesRepository } from "./games.repository.js";

/** As many as one request to IGDB brings back with room to spare. */
export const RECHECK_PER_DAY = 200;

/**
 * Reads again from IGDB the games coming out soon or just out, the stalest
 * first. A date there moves as it firms up ("2027", then "Q1 2027", then a
 * day), and nothing else asked again, so a game kept the 31 December it
 * was imported with long after IGDB knew better.
 */
export const refreshUpcomingReleases = async (
  provider: Pick<GamesProvider, "getByIds">,
  repo: Pick<GamesRepository, "upcomingToRecheck" | "upsertMany">,
): Promise<{ releases: number }> => {
  const igdbIds = await repo.upcomingToRecheck(RECHECK_PER_DAY);
  if (igdbIds.length === 0) return { releases: 0 };
  const games = await provider.getByIds(igdbIds);
  await repo.upsertMany(games);
  return { releases: games.length };
};
