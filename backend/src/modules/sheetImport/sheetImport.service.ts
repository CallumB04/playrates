import {
  loggableSystems,
  type SheetImportInput,
  type SheetImportResult,
  type SheetImportRow,
  type SheetMatch,
} from "@playrates/shared";
import type { GameLogRow } from "../../types/database.types.js";
import type { GameLogsRepository } from "../game-logs/gameLogs.repository.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { GameRowWithPlatforms } from "../games/games.mapper.js";
import type { PlatformsRepository } from "../platforms/platforms.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";

const FILL_AT_ONCE = 10;

/** Hours, a rating and dates mean something only for a game that's been
 *  picked up; on the backlog or the wishlist they're left off. */
const started = (status: SheetImportRow["status"]) =>
  status === "played" || status === "playing";

/** The sheet's console, if the game is on it: a log names only a console
 *  its game was released on, so one that isn't is left off, not refused. */
export const systemFor = (
  row: SheetImportRow,
  game: GameRowWithPlatforms,
  platformOf: Map<string, string>,
): { platform_slug: string; system_slug: string } | null => {
  if (!row.system || !platformOf.has(row.system)) return null;
  const listed = loggableSystems(
    game.game_systems?.map((s) => s.system_slug) ?? [],
  );
  if (listed.length > 0 && !listed.includes(row.system)) return null;
  return {
    platform_slug: platformOf.get(row.system)!,
    system_slug: row.system,
  };
};

/** A new log from a sheet's row. */
export const newLog = (
  row: SheetImportRow,
  system: { platform_slug: string; system_slug: string } | null,
): Partial<GameLogRow> => {
  const on = started(row.status);
  return {
    status: row.status,
    played_status: row.status === "played" ? (row.playedStatus ?? null) : null,
    rating: on ? (row.rating ?? null) : null,
    hours_played: on ? (row.hours ?? null) : null,
    start_date: on ? (row.startDate ?? null) : null,
    finish_date: on ? (row.finishDate ?? null) : null,
    platform_slug: system?.platform_slug ?? null,
    system_slug: system?.system_slug ?? null,
  };
};

/** Which of a game's logs a sheet's row fills in: the one on its console,
 *  else the one with none, else its only log. */
export const fillTarget = (
  logs: GameLogRow[],
  system: string | null | undefined,
): GameLogRow | undefined =>
  (system ? logs.find((l) => l.system_slug === system) : undefined) ??
  logs.find((l) => l.system_slug === null) ??
  (logs.length === 1 ? logs[0] : undefined);

/** What the sheet knows that the log leaves blank, and nothing else:
 *  nothing the member set is written over. */
export const blanksFilled = (
  log: GameLogRow,
  row: SheetImportRow,
): Partial<GameLogRow> => {
  const patch: Partial<GameLogRow> = {};
  if (!started(log.status as SheetImportRow["status"])) return patch;
  if (log.rating === null && row.rating) patch.rating = row.rating;
  if (log.hours_played === null && row.hours) patch.hours_played = row.hours;
  if (log.status === "played" && log.played_status === null && row.playedStatus)
    patch.played_status = row.playedStatus;
  const start = log.start_date ?? row.startDate ?? null;
  const finish = log.finish_date ?? row.finishDate ?? null;
  // Only dates that agree with each other: a finish before the start
  // would be refused.
  if (start && finish && finish < start) return patch;
  if (log.start_date === null && row.startDate)
    patch.start_date = row.startDate;
  if (log.finish_date === null && row.finishDate)
    patch.finish_date = row.finishDate;
  return patch;
};

export const createSheetImportService = ({
  games,
  gameLogs,
  platforms,
  profiles,
  imported,
}: {
  games: Pick<GamesRepository, "matchTitles" | "findByIds">;
  gameLogs: Pick<
    GameLogsRepository,
    "listByUserAndGames" | "createMany" | "update"
  >;
  platforms: Pick<PlatformsRepository, "listSystems">;
  profiles: Pick<ProfilesRepository, "findById">;
  /** Told how many games each import brought in. */
  imported: (
    userId: string,
    result: { added: number; updated: number },
  ) => Promise<void>;
}) => {
  const showsAdult = async (userId: string) =>
    (await profiles.findById(userId))?.show_sexual_content ?? false;

  const logsByGame = async (userId: string, gameIds: number[]) => {
    const byGame = new Map<number, GameLogRow[]>();
    for (const log of await gameLogs.listByUserAndGames(userId, gameIds)) {
      byGame.set(log.game_id, [...(byGame.get(log.game_id) ?? []), log]);
    }
    return byGame;
  };

  return {
    /** Each name's best game, in the order the names came. */
    async match(userId: string, titles: string[]): Promise<SheetMatch[]> {
      const hits = await games.matchTitles(titles, await showsAdult(userId));
      const ids = [...new Set(hits.map((h) => h.id))];
      const [rows, logged] = await Promise.all([
        games.findByIds(ids),
        logsByGame(userId, ids),
      ]);
      const byId = new Map(rows.map((r) => [r.id, r]));
      const byOrd = new Map(hits.map((h) => [h.ord, h]));
      return titles.map((_, i) => {
        const hit = byOrd.get(i + 1);
        const row = hit && byId.get(hit.id);
        if (!hit || !row) return { game: null, sure: false, logged: false };
        return {
          game: {
            id: row.id,
            title: row.title,
            coverUrl: row.box_art_url ?? row.cover_url,
            releaseDate: row.release_date,
          },
          sure: hit.tier === 0,
          logged: logged.has(row.id),
        };
      });
    },

    /**
     * Adds the games the member chose, and fills the blanks on any they'd
     * logged already. A game that isn't in the catalogue, or is hidden from
     * them, is passed over rather than failing the rest.
     */
    async import(
      userId: string,
      input: SheetImportInput,
    ): Promise<SheetImportResult> {
      const ids = input.games.map((g) => g.gameId);
      const [rows, adult, systems, already] = await Promise.all([
        games.findByIds(ids),
        showsAdult(userId),
        platforms.listSystems(),
        logsByGame(userId, ids),
      ]);
      const byId = new Map(
        rows
          .filter((r) => adult || !r.has_sexual_content)
          .map((r) => [r.id, r]),
      );
      const platformOf = new Map(systems.map((s) => [s.slug, s.platform_slug]));

      const fresh = input.games.filter(
        (g) => byId.has(g.gameId) && !already.has(g.gameId),
      );
      const added = await gameLogs.createMany(
        userId,
        fresh.map((g) => ({
          gameId: g.gameId,
          patch: newLog(g, systemFor(g, byId.get(g.gameId)!, platformOf)),
        })),
      );

      const patches = input.games.flatMap((g) => {
        const target = already.has(g.gameId)
          ? fillTarget(already.get(g.gameId)!, g.system)
          : undefined;
        if (!target || !byId.has(g.gameId)) return [];
        const patch = blanksFilled(target, g);
        return Object.keys(patch).length > 0 ? [{ id: target.id, patch }] : [];
      });
      // A few at a time: each is a request of its own.
      for (let i = 0; i < patches.length; i += FILL_AT_ONCE) {
        await Promise.all(
          patches
            .slice(i, i + FILL_AT_ONCE)
            .map(({ id, patch }) => gameLogs.update(id, patch)),
        );
      }

      await imported(userId, { added, updated: patches.length });
      return {
        added,
        updated: patches.length,
        skipped: input.games.length - fresh.length - patches.length,
      };
    },
  };
};

export type SheetImportService = ReturnType<typeof createSheetImportService>;
