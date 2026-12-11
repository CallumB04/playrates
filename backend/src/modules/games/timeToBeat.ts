import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { GameRow } from "../../types/database.types.js";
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

/* A game asked about and found without times is asked again after this. */
const RECHECK_MS = 7 * 24 * 60 * 60 * 1000;

type TimeToBeatRow = Pick<
  GameRow,
  "igdb_id" | "release_date" | "time_to_beat_count" | "time_to_beat_checked_at"
>;

/**
 * Whether a game is worth asking IGDB about on its own: one from IGDB, out
 * already (one that isn't has no times), without times yet, and not asked
 * about in the last week.
 */
export const needsTimeToBeat = (
  row: TimeToBeatRow,
  now = new Date(),
): boolean => {
  if (row.igdb_id === null || row.time_to_beat_count != null) return false;
  if (!row.release_date || row.release_date > now.toISOString().slice(0, 10))
    return false;
  const checked = row.time_to_beat_checked_at;
  return !checked || now.getTime() - Date.parse(checked) > RECHECK_MS;
};

/**
 * Asks IGDB for these games' times and keeps what it has, marking each as
 * asked about, found or not. For a game opened before the daily job has
 * reached it, and for a backfill.
 */
export const fillTimesToBeat = async (
  provider: Pick<GamesProvider, "timesToBeatOf">,
  repo: Pick<GamesRepository, "setTimesToBeat" | "markTimesToBeatChecked">,
  games: { id: number; igdb_id: number | null }[],
): Promise<{ asked: number; filled: number }> => {
  const asked = games.filter(
    (g): g is { id: number; igdb_id: number } => g.igdb_id !== null,
  );
  if (asked.length === 0) return { asked: 0, filled: 0 };
  const rows = await provider.timesToBeatOf(asked.map((g) => g.igdb_id));
  const filled = rows.length > 0 ? await repo.setTimesToBeat(rows) : 0;
  await repo.markTimesToBeatChecked(asked.map((g) => g.id));
  return { asked: asked.length, filled };
};
