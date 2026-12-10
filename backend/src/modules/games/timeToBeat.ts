import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { GamesRepository } from "./games.repository.js";

/**
 * Brings every game's time to beat up to date with the provider's. IGDB's
 * whole list is a couple of dozen pages, so it is read in full each day
 * rather than tracked, and only what changed is written.
 */
export const refreshTimesToBeat = async (
  provider: Pick<GamesProvider, "allTimesToBeat">,
  repo: Pick<GamesRepository, "setTimesToBeat">,
): Promise<{ timesToBeat: number }> => {
  const rows = await provider.allTimesToBeat();
  if (rows.length === 0) return { timesToBeat: 0 };
  return { timesToBeat: await repo.setTimesToBeat(rows) };
};
