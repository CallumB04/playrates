import { Router } from "express";
import { memoFor } from "../../lib/memo.js";
import type { GameLogsRepository } from "../game-logs/gameLogs.repository.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";

export interface StatsCounts {
  userCount: number;
  gameCount: number;
  logCount: number;
}

/** Head-only counts, so the home page shows totals without fetching rows. */
export const createStatsRouter = (
  profiles: ProfilesRepository,
  games: GamesRepository,
  gameLogs: GameLogsRepository,
): Router => {
  const router = Router();
  /* Counted for every visit to the home page, a hundred thousand games took
     the database most of a second and left it too busy for the rest. The
     three move by a few a day. */
  const counts = memoFor(10 * 60_000, async (): Promise<StatsCounts> => {
    const [userCount, gameCount, logCount] = await Promise.all([
      profiles.count(),
      games.count(),
      gameLogs.count(),
    ]);
    return { userCount, gameCount, logCount };
  });

  router.get("/", async (_req, res) => {
    res.json(await counts());
  });

  return router;
};
