import type { ArtTone, GameBackdrop, GameQuery } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import { afterResponse } from "../../lib/afterResponse.js";
import { memoFor } from "../../lib/memo.js";
import {
  hasLongWord,
  matchesFromStart,
  searchWords,
} from "../../lib/searchKey.js";
import { likePrefix, likeTerm } from "../../lib/likeTerm.js";
import type {
  ExternalGame,
  ExternalTimeToBeat,
} from "../../providers/games/GamesProvider.js";
import type { GameRowWithPlatforms } from "./games.mapper.js";
import { toRow } from "./gameRow.js";
import { inTime } from "./inTime.js";

export const RATING_BUCKETS = 20;

/** UTC, which is what release_date is stored in. */
const today = (): string => new Date().toISOString().slice(0, 10);

const SELECT_WITH_RELATIONS =
  "*, game_platforms(platform_slug), game_systems(system_slug), game_genres(genre_slug)";

export interface GameStatsRow {
  status: string;
  count: number;
}

/** What puts a game on one of the library's shelves. */
export interface ShelfPick {
  /** IGDB players' time to beat, in hours. */
  hours?: { from: number; to?: number; of: "mainStory" | "withExtras" };
  releasedBefore?: string;
}

export interface GamesRepository {
  findById(id: number): Promise<GameRowWithPlatforms | null>;
  findByIgdbId(igdbId: number): Promise<GameRowWithPlatforms | null>;
  /** In no particular order; ids with no game are left out. */
  findByIds(ids: number[]): Promise<GameRowWithPlatforms[]>;
  list(
    query: GameQuery,
    from: number,
    to: number,
    excludeLoggedForUser?: string,
    /** Opt-in, read from the caller's profile. Off hides flagged games. */
    showSexualContent?: boolean,
  ): Promise<{
    rows: GameRowWithPlatforms[];
    total: number;
    /** Nothing matched the search, and these are the titles nearest it. */
    approximate?: boolean;
  }>;
  /** The best known games that fit, with nothing rated for adults. */
  shelf(
    pick: ShelfPick,
    limit: number,
    exceptIgdbIds: readonly number[],
  ): Promise<GameRowWithPlatforms[]>;
  /** Ranked best first. `exact` is how many matched outright rather than
   *  by being close to what was typed. */
  searchLocal(
    term: string,
    limit: number,
    showSexualContent: boolean,
  ): Promise<{
    rows: GameRowWithPlatforms[];
    exact: number;
    /** One of them is called exactly what was typed. */
    named: boolean;
  }>;
  /** Each name's best game, as the search box would find it: ord is the
   *  name's place in the list from 1, tier 0 an exact title. A name with no
   *  game has no row. */
  matchTitles(
    titles: string[],
    showSexualContent: boolean,
  ): Promise<{ ord: number; id: number; tier: number }[]>;
  upsertMany(games: ExternalGame[]): Promise<number[]>;
  /** Keeps a game's pictures once fetched, so IGDB is asked once a game. */
  setBackdrops(id: number, backdrops: GameBackdrop[]): Promise<void>;
  /** Keeps whether a picture is dark or pale, with which picture it was. */
  setArtTone(id: number, url: string, tone: ArtTone): Promise<void>;
  statusCounts(gameId: number): Promise<{
    byStatus: Record<string, number>;
    byPlayedStatus: Record<string, number>;
  }>;
  ratingSummary(
    gameId: number,
  ): Promise<{ average: number | null; count: number; buckets: number[] }>;
  /** This site's own figures for a game, as distinct from IGDB's. */
  playratesStats(gameId: number): Promise<{
    avgHoursPlayed: number | null;
    avgHoursToBeat: number | null;
    avgCompletion: number | null;
    achievementTrackedCount: number;
  }>;
  /**
   * Writes an upstream game onto a row that already exists, by our id. How a
   * game from before IGDB becomes an IGDB one without losing the logs,
   * reviews and threads that point at it.
   */
  applyExternal(id: number, game: ExternalGame): Promise<void>;
  count(): Promise<number>;
  /** Counts the plain lists again: how many games there are in all, and in
   *  each genre, platform and console. Returns how many were kept. */
  refreshTotals(): Promise<number>;
  /** Which of these upstream ids are already in the catalogue. */
  existingIgdbIds(igdbIds: number[]): Promise<number[]>;
  /** Games of a series, best known first, leaving one game out. Spin-offs
   *  share a series with the main games, and by date a card game or a
   *  racing side-game would sit beside the numbered ones. */
  listSeries(
    seriesId: number,
    exceptId: number,
    limit: number,
    showSexualContent: boolean,
  ): Promise<GameRowWithPlatforms[]>;
  /** A developer's games, best known first, leaving some out. */
  listByDeveloper(
    developer: string,
    exceptIds: number[],
    limit: number,
    showSexualContent: boolean,
  ): Promise<GameRowWithPlatforms[]>;
  /** Whichever of these IGDB ids are in the catalogue, in the order given. */
  listByIgdbIds(
    igdbIds: number[],
    showSexualContent: boolean,
  ): Promise<GameRowWithPlatforms[]>;
  setTrending(id: number, isTrending: boolean): Promise<void>;
  /** Makes exactly these games trending, ranked in the order given. */
  replaceTrending(ids: number[]): Promise<void>;
  /** Writes upstream times to beat onto the games with those upstream ids,
   *  returning how many changed. */
  setTimesToBeat(rows: ExternalTimeToBeat[]): Promise<number>;
  /** Notes that IGDB was just asked for these games' times. */
  markTimesToBeatChecked(ids: number[]): Promise<void>;
  /** IGDB ids of games out in the last month or still to come, not read
   *  from IGDB for two days, the stalest first. */
  upcomingToRecheck(limit: number): Promise<number[]>;
  /** Notes that these were just read from IGDB, whether or not it had
   *  anything new. */
  markRechecked(igdbIds: number[]): Promise<void>;
}

/**
 * Matches by the rules in lib/gameMatch.ts: the search key within the title
 * or one of the game's other names, or every word of it within the title. A
 * term of nothing but punctuation has no key, and falls back to the title.
 */
const matchTitle = <
  B extends {
    ilike: (column: string, pattern: string) => B;
    like: (column: string, pattern: string) => B;
    or: (filters: string) => B;
  },
>(
  builder: B,
  term: string,
): B => {
  const words = searchWords(term);
  const key = words.join("");
  if (!key) return builder.ilike("title", likeTerm(term));
  // The key is lower case already, so LIKE, which the prefix index serves.
  if (key.length === 2) {
    // Or one of its other names, whole: "cs".
    return builder.or(
      [
        `search_title.like.${key}*`,
        `search_alt.eq.${key}`,
        `search_alt.like."${key} *"`,
        `search_alt.like."* ${key}"`,
        `search_alt.like."* ${key} *"`,
      ].join(","),
    );
  }
  if (matchesFromStart(key)) {
    return builder.like("search_title", likePrefix(key));
  }
  // Keys are a-z and 0-9 alone, so nothing here needs quoting.
  const anyOrder = hasLongWord(words)
    ? [`and(${words.map((w) => `search_title.like.*${w}*`).join(",")})`]
    : [];
  return builder.or(
    [
      `search_title.like.*${key}*`,
      `search_alt.like.*${key}*`,
      ...anyOrder,
    ].join(","),
  );
};

/** PostgREST's answer to a page past the last. */
const PAST_THE_END = "PGRST103";

/** Postgres stopping a query that ran past the time limit. */
const TIMED_OUT = "57014";

/** How long a search gets before the quick one answers instead. */
const SEARCH_PATIENCE_MS = 4000;

/** How long a page of games waits to say how many there are in all. */
const COUNT_PATIENCE_MS = 1500;

const TOTALS_KEPT_MS = 10 * 60_000;
const TOTALS_KEPT = 500;

/** What public.refresh_catalogue_totals counts, a call for each. */
const TOTAL_KINDS = ["all", "genre", "platform", "system"] as const;

/** One of the lists public.catalogue_totals keeps a figure for. */
interface PlainList {
  p_platform: string | null;
  p_systems: string[];
  p_genres: string[];
  p_window: "any" | "released" | "upcoming";
  p_include_sexual: boolean;
}

interface Hit {
  id: number;
  tier: number;
}

/** What public.search_games returns as the tier of a typo match. */
const CLOSE_TIER = 3;

/** How far down search_games' ranking a relevance sort reads. */
const RELEVANCE_DEPTH = 200;

/** Fewer library matches than this, and typo matches join them. */
const THIN_RESULTS = 8;

/** Swaps each game's platform, system and genre links for the upstream
 *  ones, adding any genre not seen before. */
const replaceLinks = async (
  db: Db,
  games: { id: number; game: ExternalGame }[],
): Promise<void> => {
  if (games.length === 0) return;
  const gameIds = games.map((g) => g.id);

  const genres = new Map<string, string>();
  for (const { game } of games) {
    for (const genre of game.genres) genres.set(genre.slug, genre.name);
  }
  if (genres.size > 0) {
    const { error } = await db.from("genres").upsert(
      [...genres].map(([slug, name]) => ({ slug, name })),
      { onConflict: "slug", ignoreDuplicates: true },
    );
    if (error) throw error;
  }

  // replace the links rather than accumulating duplicates
  for (const table of ["game_platforms", "game_systems", "game_genres"]) {
    const { error } = await db.from(table).delete().in("game_id", gameIds);
    if (error) throw error;
  }

  const links: [string, string, Record<string, unknown>[]][] = [
    [
      "game_platforms",
      "game_id,platform_slug",
      games.flatMap(({ id, game }) =>
        game.platformSlugs.map((slug) => ({
          game_id: id,
          platform_slug: slug,
        })),
      ),
    ],
    [
      "game_systems",
      "game_id,system_slug",
      games.flatMap(({ id, game }) =>
        game.systemSlugs.map((slug) => ({ game_id: id, system_slug: slug })),
      ),
    ],
    [
      "game_genres",
      "game_id,genre_slug",
      games.flatMap(({ id, game }) =>
        game.genres.map((genre) => ({ game_id: id, genre_slug: genre.slug })),
      ),
    ],
  ];
  /* Two searches can replace the same game's links at once, and the later
     insert would find the earlier one's rows already there. */
  for (const [table, onConflict, rows] of links) {
    if (rows.length === 0) continue;
    const { error } = await db
      .from(table)
      .upsert(rows, { onConflict, ignoreDuplicates: true });
    if (error) throw error;
  }
};

export const createGamesRepository = (db: Db): GamesRepository => {
  // Figures already asked for, by the list they count.
  const totals = new Map<string, () => Promise<number>>();
  const remembered = (
    key: string,
    load: () => Promise<number>,
  ): Promise<number> => {
    let total = totals.get(key);
    if (!total) {
      total = memoFor(TOTALS_KEPT_MS, load);
      // The oldest makes room: filters can be put together any number of ways.
      if (totals.size >= TOTALS_KEPT) totals.delete([...totals.keys()][0]!);
      totals.set(key, total);
    }
    return total();
  };

  const recount = async (list: PlainList): Promise<number> => {
    const { data, error } = await db.rpc("recount_catalogue_total", list);
    if (error) throw error;
    if (data === null) throw new Error("Already being counted");
    return Number(data);
  };

  /* Counted once a day for every plain list and kept in the database, as each
     new server counting a hundred thousand games had a visitor wait on it. */
  const plainTotal = (list: PlainList): Promise<number> =>
    remembered(JSON.stringify(list), async () => {
      const { data, error } = await db.rpc("catalogue_total", list);
      if (error) throw error;
      const [kept] = (data ?? []) as { total: number; stale: boolean }[];
      if (!kept) return recount(list);
      // A day old is near enough to show; the next to ask gets the new one.
      if (kept.stale) afterResponse(recount(list));
      return Number(kept.total);
    });

  /** The best matches, and whether they're only the quick ones: a search that
   *  runs out of time answers with the games that are cheap to find. */
  const rankedHits = async (
    term: string,
    limit: number,
    showSexualContent: boolean,
  ): Promise<{ hits: Hit[]; hurried: boolean }> => {
    const args = {
      p_query: term,
      p_limit: limit,
      p_include_sexual: showSexualContent,
    };
    const full = await inTime(
      SEARCH_PATIENCE_MS,
      Promise.resolve(db.rpc("search_games", args)),
    );
    if (full && !full.error) {
      return { hits: (full.data ?? []) as Hit[], hurried: false };
    }
    if (full?.error && full.error.code !== TIMED_OUT) throw full.error;
    const quick = await db.rpc("search_games_quick", args);
    if (quick.error) throw quick.error;
    return { hits: (quick.data ?? []) as Hit[], hurried: true };
  };

  const readByIds = async (ids: number[]): Promise<GameRowWithPlatforms[]> => {
    if (ids.length === 0) return [];
    const { data, error } = await db
      .from("games")
      .select(SELECT_WITH_RELATIONS)
      .in("id", ids);
    if (error) throw error;
    return (data ?? []) as GameRowWithPlatforms[];
  };

  return {
    async findById(id) {
      const { data, error } = await db
        .from("games")
        .select(SELECT_WITH_RELATIONS)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return (data as GameRowWithPlatforms | null) ?? null;
    },

    findByIds: readByIds,

    async findByIgdbId(igdbId) {
      const { data, error } = await db
        .from("games")
        .select(SELECT_WITH_RELATIONS)
        .eq("igdb_id", igdbId)
        .maybeSingle();
      if (error) throw error;
      return (data as GameRowWithPlatforms | null) ?? null;
    },

    async shelf({ hours, releasedBefore }, limit, exceptIgdbIds) {
      let builder = db
        .from("games")
        .select("id")
        .eq("has_sexual_content", false)
        .or("box_art_url.not.is.null,cover_url.not.is.null")
        .or('esrb_rating.is.null,esrb_rating.not.in.("Mature","Adults Only")')
        .or("pegi_rating.is.null,pegi_rating.neq.18")
        // How long an online game takes says little: it never ends.
        .not("single_player", "is", false)
        .or(`igdb_id.is.null,igdb_id.not.in.(${exceptIgdbIds.join(",")})`);
      if (hours) {
        const beat =
          hours.of === "mainStory"
            ? "time_to_beat_main_sort"
            : "time_to_beat_sort";
        builder = builder.gte(beat, hours.from * 3600);
        if (hours.to) {
          builder = builder.lte(beat, hours.to * 3600);
        }
      }
      if (releasedBefore) builder = builder.lt("release_date", releasedBefore);
      const { data, error } = await builder
        .order("log_count", { ascending: false, nullsFirst: false })
        .order("igdb_rating_count", { ascending: false, nullsFirst: false })
        .order("id")
        .limit(limit);
      if (error) throw error;
      const ids = (data ?? []).map((row) => row.id as number);
      const byId = new Map((await readByIds(ids)).map((row) => [row.id, row]));
      return ids.flatMap((id) => byId.get(id) ?? []);
    },

    async list(query, from, to, excludeLoggedForUser, showSexualContent) {
      const run = async (
        closeIds?: number[],
        first = from,
        last = to,
        leaveOut: number[] = [],
        counted = query.count !== false,
      ): Promise<{ rows: GameRowWithPlatforms[]; total: number }> => {
        const plain =
          !closeIds &&
          !query.search &&
          query.trending === undefined &&
          !excludeLoggedForUser &&
          !query.releasedAfter &&
          !query.releasedBefore &&
          !query.forTeens &&
          query.sort !== "shortest" &&
          query.sort !== "longest";

        const matching = (options?: { count: "exact"; head: true }) => {
          /* Paged on ids alone, then read in full: PostgREST builds the links
           of every row it skips past, so page 400 built nearly ten thousand
           to show twenty-four. */
          const select = ["id"];
          if (excludeLoggedForUser) select.push("own_logs:game_logs()");
          let builder = db.from("games").select(select.join(", "), options);

          if (closeIds) builder = builder.in("id", closeIds);
          else if (query.search) builder = matchTitle(builder, query.search);
          if (leaveOut.length > 0) {
            builder = builder.not("id", "in", `(${leaveOut.join(",")})`);
          }
          if (query.trending !== undefined) {
            builder = builder.eq("is_trending", query.trending);
          }
          if (!showSexualContent) {
            builder = builder.eq("has_sexual_content", false);
          }

          /* The game's own copies of its links, which an index serves. An
           inner join on the link tables ran a subquery per game, and a rare
           pair walked the whole catalogue past the timeout. */
          // Several values in one filter match any of them.
          if (query.genre) {
            builder = builder.overlaps("genre_slugs", query.genre);
          }
          if (query.platform) {
            builder = builder.contains("platform_slugs", [query.platform]);
          }
          if (query.system) {
            builder = builder.overlaps("system_slugs", query.system);
          }

          /* "Hide games I have already logged", as an anti-join: games with no
           log of theirs. Reading their logged ids first and passing them back
           stopped at 1000, and past a few hundred made a URL too long. */
          if (excludeLoggedForUser) {
            builder = builder
              .eq("own_logs.user_id", excludeLoggedForUser)
              .is("own_logs", null);
          }

          // A rating not known isn't one for adults.
          if (query.forTeens) {
            builder = builder
              .or(
                'esrb_rating.is.null,esrb_rating.not.in.("Mature","Adults Only")',
              )
              .or("pegi_rating.is.null,pegi_rating.neq.18");
          }

          if (query.releasedAfter) {
            builder = builder.gte("release_date", query.releasedAfter);
          }
          if (query.releasedBefore) {
            builder = builder.lte("release_date", query.releasedBefore);
          }

          /* "Newest" means newest *released*: an announced game's date is a
           plan, not a release, and those would take the whole front of this
           sort. A caller's own releasedBefore still narrows it further, since
           both bounds apply. */
          if (query.sort === "released") {
            builder = builder.lte("release_date", today());
          }
          if (query.sort === "upcoming") {
            builder = builder.gt("release_date", today());
          }
          if (query.sort === "shortest" || query.sort === "longest") {
            builder = builder.not("time_to_beat_main_sort", "is", null);
          }
          return builder;
        };
        type Matching = ReturnType<typeof matching>;

        const countOf = async (builder: Matching): Promise<number> => {
          const { count, error } = await builder;
          if (error) throw error;
          return count ?? 0;
        };

        /* Log count is the default: this site's own figures should order it.
         IGDB's rating count sits underneath as a hidden second key, because
         almost nothing is logged yet and log_count alone leaves a hundred
         thousand rows of zero ordered by id. It isn't offered as a sort of its
         own — somebody else's popularity figure would read as ours. */
        const sorted = (builder: Matching): Matching => {
          const desc = { ascending: false, nullsFirst: false } as const;
          switch (query.sort) {
            case "title":
              return builder.order("title");
            case "released":
              return builder.order("release_date", desc);
            case "upcoming":
              return builder.order("release_date", { ascending: true });
            case "rating":
              /* Our ratings, not IGDB's. The count is a second key so one lone
               10.0 doesn't outrank a game fifty people settled at 9.2. */
              return builder
                .order("avg_rating", desc)
                .order("rating_count", desc);
            case "critic":
              return builder.order("critic_score", desc);
            case "shortest":
              return builder.order("time_to_beat_main_sort", {
                ascending: true,
              });
            case "longest":
              return builder.order("time_to_beat_main_sort", {
                ascending: false,
              });
            case "acclaimed":
              return builder.order("acclaim", desc).order("critic_score", desc);
            default:
              // The trending set comes ranked from IGDB; keep its order.
              return (
                query.trending === true
                  ? builder.order("trending_rank", {
                      ascending: true,
                      nullsFirst: false,
                    })
                  : builder
              )
                .order("log_count", desc)
                .order("igdb_rating_count", desc);
          }
        };

        /* The tiebreaker is not optional. Every sort key above collides, and
         Postgres gives no stable order among equal rows — so deep paging would
         show some rows twice and skip others. */
        const idsOf = async (
          builder: Matching,
          start: number,
          end: number,
        ): Promise<number[]> => {
          const { data, error } = await builder.order("id").range(start, end);
          if (error?.code === PAST_THE_END) return [];
          if (error) throw error;
          // the select string is built at runtime, so supabase-js cannot infer it
          return ((data ?? []) as unknown as { id: number }[]).map(
            (row) => row.id,
          );
        };

        const wanted = last - first + 1;
        /* Six games in seven have no critics' score, and they come last. The
           ones that have are read alone, through an index of just those, and
           the rest only once those run out. */
        const score =
          closeIds || query.search
            ? null
            : query.sort === "acclaimed"
              ? "acclaim"
              : query.sort === "critic"
                ? "critic_score"
                : null;
        const pageOfIds = async (): Promise<number[]> => {
          if (!score) return idsOf(sorted(matching()), first, last);
          const scored = (builder: Matching) => builder.not(score, "is", null);
          const ids = await idsOf(sorted(scored(matching())), first, last);
          if (ids.length === wanted) return ids;
          const before =
            ids.length > 0 || first === 0
              ? first + ids.length
              : await countOf(scored(matching({ count: "exact", head: true })));
          const rest = await idsOf(
            matching().is(score, null),
            Math.max(0, first - before),
            last - before,
          );
          return [...ids, ...rest];
        };

        const ids = await pageOfIds();
        const shown = first + ids.length;

        const totalOf = async (): Promise<number> => {
          // Uncounted, the total is only what this page reached.
          if (!counted) return shown;
          // A page that comes back short has found the end.
          if (ids.length < wanted && (ids.length > 0 || first === 0)) {
            return shown;
          }
          const count = (): Promise<number> =>
            countOf(matching({ count: "exact", head: true }));
          const filters = {
            ...query,
            page: undefined,
            limit: undefined,
            closeIds,
            leaveOut,
            showSexualContent,
            day: today(),
          };
          const total = await inTime(
            COUNT_PATIENCE_MS,
            plain
              ? plainTotal({
                  p_platform: query.platform ?? null,
                  p_systems: query.system ?? [],
                  p_genres: query.genre ?? [],
                  p_window:
                    query.sort === "released" || query.sort === "upcoming"
                      ? query.sort
                      : "any",
                  p_include_sexual: !!showSexualContent,
                })
              : // Their own logs change it, and they'd see it hadn't.
                excludeLoggedForUser
                ? count()
                : remembered(JSON.stringify(filters), count),
          ).catch(() => undefined);
          // Nothing at all: the end is somewhere before this page.
          if (ids.length === 0) return Math.min(total ?? first, first);
          /* A kept total can be behind, and one that took too long isn't
             waited for: a full page has another after it, as far as anyone
             knows. */
          return Math.max(total ?? shown + 1, shown);
        };

        const [read, total] = await Promise.all([readByIds(ids), totalOf()]);
        const byId = new Map(read.map((row) => [row.id, row]));
        return { rows: ids.flatMap((id) => byId.get(id) ?? []), total };
      };

      if (query.sort === "relevance" && query.search) {
        /* Ranked as search_games ranks: the closest titles first, the most
         played among equals. Its typo matches join only when the outright
         ones are thin, as below. The filters still apply, so the ranked
         ids go through the list and come back in rank order. */
        const { hits: ranked } = await rankedHits(
          query.search,
          RELEVANCE_DEPTH,
          showSexualContent ?? false,
        );
        const exact = ranked.filter((h) => h.tier < CLOSE_TIER);
        const kept = exact.length >= THIN_RESULTS ? exact : ranked;
        if (kept.length === 0) return { rows: [], total: 0 };
        const rank = new Map(kept.map((h, i) => [h.id, i]));
        const { rows } = await run(
          kept.map((h) => h.id),
          0,
          RELEVANCE_DEPTH - 1,
          [],
          false,
        );
        const sorted = [...rows].sort(
          (a, b) => rank.get(a.id)! - rank.get(b.id)!,
        );
        return {
          rows: sorted.slice(from, to + 1),
          total: sorted.length,
          ...(exact.length === 0 && { approximate: true }),
        };
      }

      if (!query.search) return run();

      const { hits: found, hurried } = await rankedHits(
        query.search,
        50,
        showSexualContent ?? false,
      );
      const ids = found.map((h) => h.id);

      /* A game called exactly what was typed comes first, whatever the
         sort: "Hades" sorted by newest is still a search for Hades. Only
         while they lead the ranking: a little-known game with "Mario" among
         its other names isn't what "mario" means. */
      const others = found.findIndex((h) => h.tier !== 0);
      const named = ids.slice(0, others === -1 ? ids.length : others);
      const search = async (closeIds?: number[]) => {
        if (named.length === 0) return run(closeIds);
        const first = await run(named, 0, named.length - 1, [], false);
        const lead = first.rows.length;
        // The page may be all exact titles; the rest are still counted.
        const rest = await run(
          closeIds?.filter((id) => !named.includes(id)),
          Math.max(0, from - lead),
          Math.max(0, to - lead),
          closeIds ? [] : named,
        );
        const shown = first.rows.slice(from, to + 1);
        return {
          rows: [...shown, ...rest.rows].slice(0, to - from + 1),
          total: lead + rest.total,
        };
      };

      // The rest of the matches would take as long again to find.
      if (hurried) return search(ids);
      const result = await search().catch((error: { code?: string }) => {
        if (error.code === TIMED_OUT) return search(ids);
        throw error;
      });
      if (result.total >= THIN_RESULTS) return result;

      /* Thin, or nothing: what search_games finds instead, which adds the
       titles nearest what was typed, typos and all, so "witchr" brings The
       Witcher and not only Witch Rise. With nothing matched outright it is
       flagged, so the page says so and still looks upstream for a game the
       catalogue may simply not have. Every page is of the same list. */
      if (ids.length <= result.total) return result;
      const wider = await search(ids);
      return result.total === 0 ? { ...wider, approximate: true } : wider;
    },

    async searchLocal(term, limit, showSexualContent) {
      const { hits: ranked } = await rankedHits(term, limit, showSexualContent);
      if (ranked.length === 0) return { rows: [], exact: 0, named: false };

      const { data, error: readError } = await db
        .from("games")
        .select(SELECT_WITH_RELATIONS)
        .in(
          "id",
          ranked.map((h) => h.id),
        );
      if (readError) throw readError;
      const byId = new Map(
        ((data ?? []) as GameRowWithPlatforms[]).map((row) => [row.id, row]),
      );
      return {
        rows: ranked.flatMap((h) => byId.get(h.id) ?? []),
        exact: ranked.filter((h) => h.tier < CLOSE_TIER).length,
        named: ranked.some((h) => h.tier === 0),
      };
    },

    async matchTitles(titles, showSexualContent) {
      const { data, error } = await db.rpc("match_game_titles", {
        p_titles: titles,
        p_include_sexual: showSexualContent,
      });
      if (error) throw error;
      const rows = (data ?? []) as { ord: number; id: number; tier: number }[];
      return rows.map((r) => ({ ord: r.ord, id: Number(r.id), tier: r.tier }));
    },

    /** Upserts a batch on the IGDB id and replaces their platform, system and
     *  genre links. */
    async setBackdrops(id, backdrops) {
      const { error } = await db
        .from("games")
        .update({ backdrops })
        .eq("id", id);
      if (error) throw error;
    },

    async setArtTone(id, url, tone) {
      const { error } = await db
        .from("games")
        .update({ art_tone: tone, art_tone_url: url })
        .eq("id", id);
      if (error) throw error;
    },

    async upsertMany(games) {
      if (games.length === 0) return [];

      const now = new Date().toISOString();
      const { data, error } = await db
        .from("games")
        .upsert(
          // Every row the same shape: a batch where some rows leave the
          // description out sends null for those, and the column refuses it.
          games.map((g) => ({ ...toRow(g, now), description: g.description })),
          { onConflict: "igdb_id", ignoreDuplicates: false },
        )
        .select("id, igdb_id");
      if (error) throw error;

      const saved = (data ?? []) as { id: number; igdb_id: number }[];
      const idByIgdbId = new Map(saved.map((r) => [r.igdb_id, r.id]));
      await replaceLinks(
        db,
        games.flatMap((g) => {
          const id = idByIgdbId.get(g.externalId);
          return id ? [{ id, game: g }] : [];
        }),
      );
      return saved.map((r) => r.id);
    },

    /* Both aggregate in SQL. Reducing in JS means pulling every row, which
     PostgREST truncates at 1000. */
    async statusCounts(gameId) {
      const { data, error } = await db
        .rpc("game_status_counts", { p_game_id: gameId })
        .single();
      if (error) throw error;

      const row = data as Record<string, number>;
      const count = (key: string) => Number(row[key] ?? 0);

      return {
        byStatus: {
          played: count("played"),
          playing: count("playing"),
          backlog: count("backlog"),
          wishlist: count("wishlist"),
        },
        /* Kept apart from byStatus: these are a slice of `played`, and summing
         one record for a total would count those logs twice. */
        byPlayedStatus: {
          finished: count("finished"),
          mastered: count("mastered"),
          shelved: count("shelved"),
          retired: count("retired"),
        },
      };
    },

    async playratesStats(gameId) {
      const { data, error } = await db
        .rpc("game_playrates_stats", { p_game_id: gameId })
        .single();
      if (error) throw error;

      const row = data as {
        avg_hours_played: number | null;
        avg_hours_to_beat: number | null;
        avg_completion: number | null;
        achievement_tracked_count: number;
      };

      return {
        avgHoursPlayed:
          row.avg_hours_played === null ? null : Number(row.avg_hours_played),
        avgHoursToBeat:
          row.avg_hours_to_beat === null ? null : Number(row.avg_hours_to_beat),
        avgCompletion:
          row.avg_completion === null ? null : Number(row.avg_completion),
        achievementTrackedCount: Number(row.achievement_tracked_count),
      };
    },

    async ratingSummary(gameId) {
      const { data, error } = await db
        .rpc("game_rating_summary", { p_game_id: gameId })
        .single();
      if (error) throw error;

      const row = data as {
        average: number | null;
        total: number;
        buckets: number[] | null;
      };

      const count = Number(row.total);
      // Postgres returns an empty array when nothing is rated; the plate wants 20.
      const buckets = (row.buckets ?? []).map(Number);
      return {
        average: count === 0 ? null : Number(row.average),
        count,
        buckets:
          buckets.length === RATING_BUCKETS
            ? buckets
            : new Array<number>(RATING_BUCKETS).fill(0),
      };
    },

    async applyExternal(id, game) {
      const { error } = await db
        .from("games")
        .update(toRow(game, new Date().toISOString()))
        .eq("id", id);
      if (error) throw error;
      await replaceLinks(db, [{ id, game }]);
    },

    count: () =>
      plainTotal({
        p_platform: null,
        p_systems: [],
        p_genres: [],
        p_window: "any",
        p_include_sexual: true,
      }),

    async refreshTotals() {
      let kept = 0;
      for (const kind of TOTAL_KINDS) {
        const { data, error } = await db.rpc("refresh_catalogue_totals", {
          p_kind: kind,
        });
        if (error) throw error;
        kept += Number(data ?? 0);
      }
      return kept;
    },

    async listSeries(seriesId, exceptId, limit, showSexualContent) {
      let builder = db
        .from("games")
        .select(SELECT_WITH_RELATIONS)
        .eq("series_id", seriesId)
        .neq("id", exceptId);
      if (!showSexualContent) builder = builder.eq("has_sexual_content", false);
      const { data, error } = await builder
        .order("igdb_rating_count", { ascending: false, nullsFirst: false })
        .order("release_date", { ascending: false, nullsFirst: false })
        .order("id")
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as GameRowWithPlatforms[];
    },

    async listByDeveloper(developer, exceptIds, limit, showSexualContent) {
      let builder = db
        .from("games")
        .select(SELECT_WITH_RELATIONS)
        .contains("developers", [developer])
        .not("id", "in", `(${exceptIds.join(",")})`);
      if (!showSexualContent) builder = builder.eq("has_sexual_content", false);
      const { data, error } = await builder
        .order("igdb_rating_count", { ascending: false, nullsFirst: false })
        .order("id")
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as GameRowWithPlatforms[];
    },

    async listByIgdbIds(igdbIds, showSexualContent) {
      if (igdbIds.length === 0) return [];
      let builder = db
        .from("games")
        .select(SELECT_WITH_RELATIONS)
        .in("igdb_id", igdbIds);
      if (!showSexualContent) builder = builder.eq("has_sexual_content", false);
      const { data, error } = await builder;
      if (error) throw error;
      const rank = new Map(igdbIds.map((id, i) => [id, i]));
      return ((data ?? []) as GameRowWithPlatforms[]).sort(
        (a, b) => rank.get(a.igdb_id!)! - rank.get(b.igdb_id!)!,
      );
    },

    async existingIgdbIds(igdbIds) {
      if (igdbIds.length === 0) return [];
      const { data, error } = await db
        .from("games")
        .select("igdb_id")
        .in("igdb_id", igdbIds);
      if (error) throw error;
      return (data ?? []).map((row) => row.igdb_id as number);
    },

    async replaceTrending(ids) {
      const { error } = await db.rpc("set_trending", { p_ids: ids });
      if (error) throw error;
    },

    async setTimesToBeat(rows) {
      let changed = 0;
      // A thousand at a time keeps each call well inside the statement timeout.
      for (let i = 0; i < rows.length; i += 1000) {
        const { data, error } = await db.rpc("set_games_time_to_beat", {
          p_rows: rows.slice(i, i + 1000).map((row) => ({
            igdb_id: row.externalId,
            hastily: row.hastily,
            normally: row.normally,
            completely: row.completely,
            count: row.count,
          })),
        });
        if (error) throw error;
        changed += data ?? 0;
      }
      return changed;
    },

    async upcomingToRecheck(limit) {
      const { data, error } = await db.rpc("games_to_recheck", {
        p_limit: limit,
      });
      if (error) throw error;
      return ((data ?? []) as { igdb_id: number }[]).map((r) => r.igdb_id);
    },

    async markRechecked(igdbIds) {
      if (igdbIds.length === 0) return;
      const { error } = await db.rpc("mark_games_rechecked", {
        p_igdb_ids: igdbIds,
      });
      if (error) throw error;
    },

    async markTimesToBeatChecked(ids) {
      if (ids.length === 0) return;
      const { error } = await db.rpc("mark_games_time_to_beat_checked", {
        p_ids: ids,
      });
      if (error) throw error;
    },

    async setTrending(id, isTrending) {
      const { error } = await db
        .from("games")
        .update({ is_trending: isTrending })
        .eq("id", id);
      if (error) throw error;
    },
  };
};
