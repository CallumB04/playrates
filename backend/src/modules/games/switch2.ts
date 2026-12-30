import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { GamesRepository } from "./games.repository.js";

const SWITCH_2 = "nintendo-switch-2";
/** The job runs daily, and Vercel can miss a run. */
const LOOK_BACK_DAYS = 4;

/**
 * Adds Switch 2 to games already here that have since come to it. A game
 * out for years isn't otherwise read from IGDB again, so one given a
 * Switch 2 edition couldn't be logged on the console. Only those missing it
 * are written, as every write leaves an old row behind.
 */
export const addSwitch2 = async (
  provider: Pick<GamesProvider, "onSwitch2Since" | "getByIds">,
  repo: Pick<GamesRepository, "listByIgdbIds" | "upsertMany">,
  now: Date,
): Promise<number> => {
  const since = new Date(now.getTime() - LOOK_BACK_DAYS * 86_400_000);
  const ids = await provider.onSwitch2Since(since);
  const missing: number[] = [];
  // In parts, as the ids go in the address of the request.
  for (let i = 0; i < ids.length; i += 200) {
    for (const row of await repo.listByIgdbIds(ids.slice(i, i + 200), true)) {
      const systems = (row.game_systems ?? []).map((s) => s.system_slug);
      if (!systems.includes(SWITCH_2)) missing.push(row.igdb_id!);
    }
  }
  if (missing.length === 0) return 0;
  const games = (await provider.getByIds(missing)).filter((game) =>
    game.systemSlugs.includes(SWITCH_2),
  );
  await repo.upsertMany(games);
  return games.length;
};
