import {
  GAME_SHELVES,
  PULL_PAGE_SIZE,
  type AdminPullInput,
  type AdminPullResult,
  type Game,
  type GameBackdrop,
  type GameEventSource,
  type GameQuery,
  type GameRelated,
  type GameShelf,
  type GameShelfKey,
  type GameStats,
  type GameTimeToBeatAnswer,
  type Paginated,
  type Pagination,
} from "@playrates/shared";
import { errorText } from "../../lib/errorText.js";
import { AppError } from "../../lib/AppError.js";
import { memoFor } from "../../lib/memo.js";
import { paginate, toRange } from "../../lib/pagination.js";
import type { GamesProvider } from "../../providers/games/GamesProvider.js";
import type { GamesRepository, ShelfPick } from "./games.repository.js";
import type {
  GameEventDraft,
  GameEventsRepository,
} from "./gameEvents.repository.js";
import { saysNothingNew } from "./gameRow.js";
import { toGame, type GameRowWithRelations } from "./games.mapper.js";
import { fillTimesToBeat, needsTimeToBeat } from "./timeToBeat.js";

/** Enough to fill a row on a wide screen without it scrolling forever. */
const RELATED_PER_ROW = 8;

/** Below this many local hits, or as many as were asked for if that's fewer,
 *  a search falls through to the provider, unless one of them is called just
 *  that. Typo matches don't count: close to what was typed is not what was
 *  meant, and a page of them would stop a missing game from ever being
 *  fetched. */
const LOCAL_RESULT_THRESHOLD = 8;

/** A trending rail shorter than this looks broken rather than curated. */
const MIN_TRENDING = 6;

/* Only the first page, and only where the rail came back short: paging
   through trending, or asking for fewer than the minimum, means the caller
   wants what is actually flagged. */
const needsTopUp = (
  query: GameQuery,
  pagination: Pagination,
  found: number,
): boolean =>
  query.trending === true &&
  pagination.page === 1 &&
  found < Math.min(MIN_TRENDING, pagination.limit);

/** "The best of 2024" and its like: the same for everyone, and the slowest
 *  lists there are, as they're ordered by one thing within another. */
const isRail = (query: GameQuery): boolean =>
  query.sort === "acclaimed" &&
  !!(query.releasedAfter || query.releasedBefore) &&
  !query.search &&
  !query.excludeLogged;
const RAIL_KEPT_MS = 5 * 60_000;
const RAILS_KEPT = 200;

/** A shelf of fewer looks like a mistake, so it isn't shown. */
const MIN_ON_SHELF = 8;
const ON_SHELF = 12;
const SHELVES_KEPT_MS = 30 * 60_000;

/** By IGDB id. Online games IGDB lists just as it does Stardew Valley, with
 *  a mode to play alone, and one that isn't for a row a 13-year-old sees. */
const NOT_ON_SHELVES = [
  17269, // Roblox
  11198, // Rocket League
  3278, // Garry's Mod
  159096, // eFootball
  340595, // Heartopia
  10233, // Brawlhalla
  119313, // Fall Guys
  119277, // Genshin Impact
  9728, // Trove
  55935, // Doki Doki Literature Club!: suicide and horror, and no age rating
];

const shelfPicks = (now: Date): Record<GameShelfKey, ShelfPick> => ({
  weekend: { hours: { from: 2, to: 10, of: "mainStory" } },
  worlds: { hours: { from: 40, of: "withExtras" } },
  // Twenty years old, whatever year it is.
  classics: { releasedBefore: `${now.getUTCFullYear() - 19}-01-01` },
});

export const createGamesService = (
  repo: GamesRepository,
  provider: GamesProvider,
  // One lookup, so this takes a function rather than the whole repository.
  viewerPrefs: (userId: string) => Promise<{ showSexualContent: boolean }>,
  events: GameEventsRepository,
) => {
  const rails = new Map<string, () => ReturnType<GamesRepository["list"]>>();
  const kept = (
    key: string,
    read: () => ReturnType<GamesRepository["list"]>,
  ) => {
    let rail = rails.get(key);
    if (!rail) {
      rail = memoFor(RAIL_KEPT_MS, read);
      // The oldest makes room: the filters can be put together any number of ways.
      if (rails.size >= RAILS_KEPT) rails.delete([...rails.keys()][0]!);
      rails.set(key, rail);
    }
    return rail();
  };

  /** The catalogue log is for the admin; a failure to write it is not the
   *  visitor's problem. */
  const record = async (
    event: GameEventDraft | GameEventDraft[],
  ): Promise<void> => {
    try {
      await events.record(event);
    } catch {
      // the log is best-effort
    }
  };

  /** Upserts, and says how many of those were new to the catalogue. */
  const upsertCounting = async (
    external: Awaited<ReturnType<GamesProvider["search"]>>,
  ): Promise<{ added: number; updated: number }> => {
    if (external.length === 0) return { added: 0, updated: 0 };
    const existing = new Set(
      await repo.existingIgdbIds(external.map((g) => g.externalId)),
    );
    await repo.upsertMany(external);
    const added = external.filter((g) => !existing.has(g.externalId)).length;
    return { added, updated: external.length - added };
  };

  /* The same for everyone and hardly changing. */
  const readShelves = memoFor(SHELVES_KEPT_MS, async () => {
    const picks = shelfPicks(new Date());
    const found = await Promise.all(
      // Enough spare for the games an earlier shelf has taken.
      GAME_SHELVES.map((key) =>
        repo.shelf(picks[key], ON_SHELF * 3, NOT_ON_SHELVES),
      ),
    );
    const shown = new Set<number>();
    return GAME_SHELVES.flatMap((key, i): GameShelf[] => {
      const rows = found[i]!.filter((r) => !shown.has(r.id)).slice(0, ON_SHELF);
      if (rows.length < MIN_ON_SHELF) return [];
      for (const row of rows) shown.add(row.id);
      return [{ key, games: rows.map(toGame) }];
    });
  });

  /** Opt-in, so signed out and unknown both mean no. */
  const canSeeExplicit = async (callerId?: string): Promise<boolean> =>
    callerId ? (await viewerPrefs(callerId)).showSexualContent : false;

  /* A page is a surface like any other: hiding a game from every listing
     and then serving it to anyone with the link is not hiding it. Not
     found rather than forbidden — that a game exists is the thing being
     withheld. */
  const requireVisible = async (id: number, callerId?: string) => {
    const row = await repo.findById(id);
    if (!row || (row.has_sexual_content && !(await canSeeExplicit(callerId)))) {
      throw AppError.notFound("Game");
    }
    return row;
  };

  return {
    /** The library's shelves to browse, each game on one of them. */
    shelves: (): Promise<GameShelf[]> => readShelves(),

    async getById(id: number, callerId?: string): Promise<Game> {
      const row = await requireVisible(id, callerId);
      return {
        ...toGame(row),
        // Said rather than waited for: IGDB can take seconds to answer.
        ...(provider.isConfigured && needsTimeToBeat(row)
          ? { timeToBeatPending: true }
          : {}),
      };
    },

    /**
     * One game's times. A game the daily job hasn't given any gets them the
     * first time it's opened, as its pictures do: IGDB is asked, and the
     * answer kept. Without IGDB, or with it down, there are none to show.
     */
    async timeToBeat(
      id: number,
      callerId?: string,
    ): Promise<GameTimeToBeatAnswer> {
      const row = await requireVisible(id, callerId);
      if (provider.isConfigured && needsTimeToBeat(row)) {
        try {
          const { filled } = await fillTimesToBeat(provider, repo, [row]);
          if (filled > 0) {
            const after = (await repo.findById(id)) ?? row;
            return { timeToBeat: toGame(after).timeToBeat ?? null };
          }
        } catch {
          // Not marked as asked, so the next visit tries again.
        }
      }
      return { timeToBeat: toGame(row).timeToBeat ?? null };
    },

    /**
     * The pictures a profile can take from this game. IGDB is asked the
     * first time and the answer kept, so it is asked once a game. An adult
     * game offers none: a profile's top is public, and shown to people who
     * have chosen not to see such games.
     */
    async backdrops(id: number): Promise<GameBackdrop[]> {
      const row = await repo.findById(id);
      if (!row) throw AppError.notFound("Game");
      if (row.has_sexual_content) return [];

      let found = row.backdrops ?? null;
      if (found === null && provider.isConfigured && row.igdb_id !== null) {
        try {
          found = await provider.backdropsOf(row.igdb_id);
          await repo.setBackdrops(id, found);
        } catch {
          // Not kept, so the next ask tries again.
          found = null;
        }
      }
      if (found && found.length > 0) return found;
      // The banner, where there is nothing else: one choice beats none.
      return row.banner_url
        ? [{ url: row.banner_url, thumbUrl: row.banner_url }]
        : [];
    },

    async refreshFromIgdb(
      id: number,
      igdbId: number,
      source: GameEventSource,
    ): Promise<boolean> {
      try {
        const external = await provider.getById(igdbId);
        if (!external) {
          await record({
            kind: "details_backfill_failed",
            source,
            gameId: id,
            data: { igdbId, error: "IGDB has no game with this id" },
          });
          return false;
        }
        await repo.applyExternal(id, external);
        return true;
      } catch (error) {
        await record({
          kind: "details_backfill_failed",
          source,
          gameId: id,
          data: { igdbId, error: errorText(error) },
        });
        return false;
      }
    },

    async list(query: GameQuery, callerId?: string): Promise<Paginated<Game>> {
      const pagination: Pagination = { page: query.page, limit: query.limit };
      const { from, to } = toRange(pagination);

      const showSexualContent = await canSeeExplicit(callerId);

      const read = () =>
        repo.list(
          query,
          from,
          to,
          query.excludeLogged ? callerId : undefined,
          showSexualContent,
        );
      const { rows, total, approximate } = isRail(query)
        ? await kept(JSON.stringify([query, showSexualContent]), read)
        : await read();

      if (approximate) {
        const page = paginate(rows.map(toGame), pagination, total);
        return { ...page, meta: { ...page.meta, approximate } };
      }
      if (!needsTopUp(query, pagination, rows.length)) {
        return paginate(rows.map(toGame), pagination, total);
      }

      /* Trending is a hand-picked set of a handful, and a viewer's content
       filter cuts into it — so the rail arrived short for most people through
       no choice of their own. Topped up with what is most logged, which is
       how the rail beside it is ordered anyway. */
      const short = Math.min(MIN_TRENDING, pagination.limit) - rows.length;
      const { rows: candidates } = await repo.list(
        { ...query, trending: undefined, sort: "logged" },
        0,
        rows.length + short - 1,
        query.excludeLogged ? callerId : undefined,
        showSexualContent,
      );

      const already = new Set(rows.map((row) => row.id));
      const topUp = candidates
        .filter((row) => !already.has(row.id))
        .slice(0, short);

      return paginate(
        [...rows, ...topUp].map(toGame),
        pagination,
        rows.length + topUp.length,
      );
    },

    /**
     * Where the page points onwards: the rest of its series, more from its
     * developer, and games like it. Each game appears once, in the first
     * of those it belongs to, so the three never repeat each other.
     */
    async getRelated(gameId: number, callerId?: string): Promise<GameRelated> {
      const [row, showSexual] = await Promise.all([
        repo.findById(gameId),
        canSeeExplicit(callerId),
      ]);
      if (!row) throw AppError.notFound("Game");
      if (row.has_sexual_content && !showSexual)
        throw AppError.notFound("Game");

      const shown = new Set<number>([row.id]);
      const take = (rows: GameRowWithRelations[]) => {
        const fresh = rows
          .filter((r) => !shown.has(r.id))
          .slice(0, RELATED_PER_ROW);
        for (const r of fresh) shown.add(r.id);
        return fresh.map(toGame);
      };

      /* The three at once. The developer's row asks for twice its share,
         so it still fills after the series takes the games they share. */
      const developer = row.developers[0] ?? null;
      const [seriesRows, developerRows, similarRows] = await Promise.all([
        row.series_id === null
          ? []
          : repo.listSeries(row.series_id, row.id, RELATED_PER_ROW, showSexual),
        developer
          ? repo.listByDeveloper(
              developer,
              [row.id],
              RELATED_PER_ROW * 2,
              showSexual,
            )
          : [],
        repo.listByIgdbIds(row.similar_igdb_ids ?? [], showSexual),
      ]);
      const seriesGames = take(seriesRows);
      const developerGames = take(developerRows);
      const similar = take(similarRows);

      return {
        series:
          row.series_name && seriesGames.length > 0
            ? { name: row.series_name, games: seriesGames }
            : null,
        developer:
          developer && developerGames.length > 0
            ? { name: developer, games: developerGames }
            : null,
        similar,
      };
    },

    async getStats(gameId: number, callerId?: string): Promise<GameStats> {
      // Alongside the counts, not before them: a bad id still rejects the
      // lot with a 404, one round trip sooner for a good one.
      const [, counts, rating, own] = await Promise.all([
        requireVisible(gameId, callerId),
        repo.statusCounts(gameId),
        repo.ratingSummary(gameId),
        repo.playratesStats(gameId),
      ]);

      const logCount = Object.values(counts.byStatus).reduce(
        (a, b) => a + b,
        0,
      );

      return {
        logCount,
        byStatus: counts.byStatus,
        byPlayedStatus: counts.byPlayedStatus,
        averageRating: rating.average,
        ratingCount: rating.count,
        ratingBuckets: rating.buckets,
        avgHoursPlayed: own.avgHoursPlayed,
        avgHoursToBeat: own.avgHoursToBeat,
        avgCompletion: own.avgCompletion,
      };
    },

    /**
     * Cache-through search: local first, then IGDB, caching what returns. Upstream
     * results are written and re-read, so the ids handed back are always ours.
     */
    async search(
      term: string,
      pagination: Pagination,
      allowRemote: boolean,
      callerId?: string,
    ): Promise<Paginated<Game>> {
      const showSexualContent = await canSeeExplicit(callerId);
      const local = await repo.searchLocal(
        term,
        pagination.limit,
        showSexualContent,
      );

      const thin =
        provider.isConfigured &&
        !local.named &&
        local.exact < Math.min(LOCAL_RESULT_THRESHOLD, pagination.limit);

      if (!thin || !allowRemote) {
        const page = paginate(
          local.rows.map(toGame),
          pagination,
          local.rows.length,
        );
        // Says it's worth asking again, with the provider allowed.
        return thin ? { ...page, meta: { ...page.meta, thin } } : page;
      }

      /* The provider is an enrichment, not the source: an outage upstream
       used to turn every thin search into a 502 over a catalogue we already
       hold locally. Saving what it found is enrichment too, and two searches
       writing the same games at once used to answer 409. */
      let external: Awaited<ReturnType<GamesProvider["search"]>> = [];
      let added: number;
      try {
        external = await provider.search(term, 20);
        /* Most of what comes back is held already, word for word, and each
           write is a row and all its links rewritten. */
        const held = new Map(
          (
            await repo.listByIgdbIds(
              external.map((g) => g.externalId),
              true,
            )
          ).map((row) => [row.igdb_id, row]),
        );
        ({ added } = await upsertCounting(
          external.filter((g) => {
            const row = held.get(g.externalId);
            return !row || !saysNothingNew(row, g);
          }),
        ));
      } catch (error) {
        await record({
          kind: "search_pull",
          source: "search",
          actorId: callerId,
          data: { term, failed: true, error: errorText(error) },
        });
        return paginate(local.rows.map(toGame), pagination, local.rows.length);
      }

      await record({
        kind: "search_pull",
        source: "search",
        actorId: callerId,
        data: { term, fetched: external.length, added, localHits: local.exact },
      });

      const { rows: refreshed } = await repo.searchLocal(
        term,
        pagination.limit,
        showSexualContent,
      );
      return paginate(refreshed.map(toGame), pagination, refreshed.length);
    },

    /** Imports a specific upstream game, or returns it if already cached. */
    async importByIgdbId(
      igdbId: number,
      actor?: { id: string; source: GameEventSource },
    ): Promise<{ game: Game; created: boolean }> {
      const existing = await repo.findByIgdbId(igdbId);
      if (existing) return { game: toGame(existing), created: false };

      if (!provider.isConfigured) {
        throw AppError.notConfigured(
          "No games provider is configured. Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET to import games.",
        );
      }

      const external = await provider.getById(igdbId);
      if (!external) throw AppError.notFound("Game");

      await repo.upsertMany([external]);

      const saved = await repo.findByIgdbId(igdbId);
      if (!saved) throw AppError.internal("Game import did not persist");

      await record({
        kind: "igdb_import",
        source: actor?.source ?? "import",
        gameId: saved.id,
        actorId: actor?.id,
        data: { igdbId, title: saved.title },
      });

      return { game: toGame(saved), created: true };
    },

    /** Brings in games released in a recent window, best known first, one
     *  IGDB request a page. */
    async pullByDate(
      input: AdminPullInput,
      actorId: string,
      today = new Date(),
    ): Promise<AdminPullResult> {
      if (!provider.isConfigured) {
        throw AppError.notConfigured(
          "No games provider is configured. Set IGDB_CLIENT_ID and IGDB_CLIENT_SECRET to pull games.",
        );
      }

      const day = (offset: number): string =>
        new Date(today.getTime() + offset * 86_400_000)
          .toISOString()
          .slice(0, 10);
      const from = day(-input.windowDays);
      // Games are listed well before release; half a year ahead catches them.
      const to = input.includeUpcoming ? day(183) : day(0);

      const result: AdminPullResult = {
        pages: 0,
        fetched: 0,
        added: 0,
        updated: 0,
        hasMore: false,
      };

      try {
        for (let page = 1; page <= input.maxPages; page++) {
          const listing = await provider.listByDate({
            from,
            to,
            page,
            pageSize: PULL_PAGE_SIZE,
          });
          result.pages = page;
          result.fetched += listing.games.length;
          const counts = await upsertCounting(listing.games);
          result.added += counts.added;
          result.updated += counts.updated;
          result.hasMore = listing.hasNext;
          if (!listing.hasNext) break;
        }
      } catch (error) {
        await record({
          kind: "manual_pull",
          source: "manual_pull",
          actorId,
          data: {
            ...input,
            from,
            to,
            ...result,
            failed: true,
            error: errorText(error),
          },
        });
        throw error;
      }

      await record({
        kind: "manual_pull",
        source: "manual_pull",
        actorId,
        data: { ...input, from, to, ...result },
      });
      return result;
    },

    async setTrending(id: number, isTrending: boolean, actorId: string) {
      const row = await repo.findById(id);
      if (!row) throw AppError.notFound("Game");
      if (row.is_trending !== isTrending) {
        await repo.setTrending(id, isTrending);
        await record({
          kind: isTrending ? "trending_set" : "trending_cleared",
          source: "admin",
          gameId: id,
          actorId,
          data: { title: row.title },
        });
      }
    },

    /** Fetches the game from IGDB again now. */
    async resyncDetails(id: number, actorId: string): Promise<boolean> {
      const row = await repo.findById(id);
      if (!row) throw AppError.notFound("Game");
      if (!row.igdb_id) {
        throw AppError.validation("This game isn’t linked to IGDB yet");
      }
      if (!provider.isConfigured) {
        throw AppError.notConfigured("No games provider is configured.");
      }

      const ok = await this.refreshFromIgdb(id, row.igdb_id, "admin");
      await record({
        kind: "details_resynced",
        source: "admin",
        gameId: id,
        actorId,
        data: { title: row.title, ok },
      });
      return ok;
    },
  };
};

export type GamesService = ReturnType<typeof createGamesService>;
