import type { PickCandidate, PickSource } from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import type { GameLogsRepository } from "../game-logs/gameLogs.repository.js";
import type { GamesRepository } from "../games/games.repository.js";
import type { ListsRepository } from "../lists/lists.repository.js";
import type { ProfilesRepository } from "../profiles/profiles.repository.js";

/** Games looked up at once, so the id list stays a sensible URL. */
const LOOKUP_BATCH = 200;

interface Entry {
  hype: number | null;
  backlogLogId: number | null;
  backlogLogs: NonNullable<PickCandidate["backlogLogs"]>;
  sources: PickSource[];
}

export const createPickNextService = ({
  gameLogs,
  games,
  lists,
  profiles,
}: {
  gameLogs: Pick<GameLogsRepository, "summariesByUser">;
  games: Pick<GamesRepository, "findByIds">;
  lists: Pick<ListsRepository, "card" | "items">;
  profiles: Pick<ProfilesRepository, "findById">;
}) => ({
  /**
   * The games to pick from: the backlog's, then each chosen list's, once
   * each. Anything already being played is left out, as there's no
   * picking up what's in your hands.
   */
  async pool(
    userId: string,
    { backlog, listIds }: { backlog: boolean; listIds: number[] },
  ): Promise<PickCandidate[]> {
    // Someone else's list answers as if it weren't there.
    const chosen = await Promise.all(
      listIds.map(async (id) => {
        const card = await lists.card(id);
        if (!card || card.user_id !== userId) throw AppError.notFound("List");
        return { card, items: await lists.items(id) };
      }),
    );
    const [logs, profile] = await Promise.all([
      gameLogs.summariesByUser(userId),
      profiles.findById(userId),
    ]);

    // Only what they play on, so a list doesn't offer every console its
    // games ever came out for.
    const owned = new Set(logs.flatMap((l) => l.system_slug ?? []));
    const playing = new Set(
      logs.filter((l) => l.status === "playing").map((l) => l.game_id),
    );
    const entries = new Map<number, Entry>();
    const entry = (gameId: number) => {
      const found = entries.get(gameId) ?? {
        hype: null,
        backlogLogId: null,
        backlogLogs: [],
        sources: [],
      };
      entries.set(gameId, found);
      return found;
    };

    if (backlog) {
      for (const log of logs) {
        if (log.status !== "backlog" || playing.has(log.game_id)) continue;
        const e = entry(log.game_id);
        if (e.sources.length === 0) e.sources.push({ kind: "backlog" });
        e.backlogLogs.push({
          id: log.id,
          system: log.system_slug,
          hype: log.hype,
        });
        // A game on the backlog for two consoles goes by its most hyped.
        if (e.backlogLogId === null || (log.hype ?? 0) > (e.hype ?? 0)) {
          e.backlogLogId = log.id;
          e.hype = log.hype;
        }
      }
    }
    for (const { card, items } of chosen) {
      for (const item of items) {
        if (playing.has(item.game_id)) continue;
        entry(item.game_id).sources.push({
          kind: "list",
          id: card.id,
          name: card.name,
        });
      }
    }

    const ids = [...entries.keys()];
    const rows = (
      await Promise.all(
        Array.from({ length: Math.ceil(ids.length / LOOKUP_BATCH) }, (_, i) =>
          games.findByIds(ids.slice(i * LOOKUP_BATCH, (i + 1) * LOOKUP_BATCH)),
        ),
      )
    ).flat();
    const adult = profile?.show_sexual_content ?? false;
    const byId = new Map(
      rows
        .filter((row) => adult || !row.has_sexual_content)
        .map((row) => [row.id, row]),
    );

    return ids.flatMap((id) => {
      const row = byId.get(id);
      if (!row) return [];
      const e = entries.get(id)!;
      return [
        {
          game: {
            id: row.id,
            slug: row.slug,
            title: row.title,
            coverUrl: row.box_art_url ?? row.cover_url,
            artworkUrl: row.banner_url ?? row.cover_url,
            releaseDate: row.release_date,
          },
          hype: e.hype,
          backlogLogId: e.backlogLogId,
          backlogLogs: e.backlogLogs,
          systems: (row.game_systems ?? [])
            .map((s) => s.system_slug)
            .filter((slug) => owned.has(slug)),
          sources: e.sources,
        },
      ];
    });
  },
});

export type PickNextService = ReturnType<typeof createPickNextService>;
