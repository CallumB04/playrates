import type { ArtTone, GameBackdrop, GameQuery } from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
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
  hours?: { from: number; to?: number };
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
  shelf(pick: ShelfPick, limit: number): Promise<GameRowWithPlatforms[]>;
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
  /* The library with no filter is most of its visits, and counting a
     hundred thousand games each time was most of each one's cost. The
     total moves by a few games a day, so it's counted every ten minutes. */
  const countAll = (showSexualContent: boolean) => async () => {
    let builder = db.from("games").select("id", { count: "exact", head: true });
    if (!showSexualContent) builder = builder.eq("has_sexual_content", false);
    const { count, error } = await builder;
    if (error) throw error;
    return count ?? 0;
  };
  // "Newest" with nothing else chosen counts every released game the same way.
  const countReleased = (showSexualContent: boolean) => async () => {
    let builder = db
      .from("games")
      .select("id", { count: "exact", head: true })
      .lte("release_date", today());
    if (!showSexualContent) builder = builder.eq("has_sexual_content", false);
    const { count, error } = await builder;
    if (error) throw error;
    return count ?? 0;
  };
  const totals = {
    familySafe: memoFor(10 * 60_000, countAll(false)),
    everything: memoFor(10 * 60_000, countAll(true)),
    releasedFamilySafe: memoFor(10 * 60_000, countReleased(false)),
    releasedEverything: memoFor(10 * 60_000, countReleased(true)),
  };
  /* A genre or platform with nothing else chosen, kept the same way. Counted
     through the link tables, which reads indexes alone: through the slug
     copies it read every match's row, eight seconds for Mac. */
  const linkedTotals = new Map<string, () => Promise<number>>();
  const linkedTotal = (
    fn: "count_linked_games" | "count_system_games" | "count_games_in_any",
    args: {
      p_genre?: string | null;
      p_genres?: string[];
      p_systems?: string[];
      p_platform?: string | null;
      p_system?: string;
      p_include_sexual: boolean;
      p_released_until?: string;
      p_released_after?: string;
    },
  ): Promise<number> => {
    const key = JSON.stringify([fn, args]);
    let total = linkedTotals.get(key);
    if (!total) {
      total = memoFor(10 * 60_000, async () => {
        const { data, error } = await db.rpc(fn, args);
        if (error) throw error;
        return Number(data ?? 0);
      });
      linkedTotals.set(key, total);
    }
    return total();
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

    async shelf({ hours, releasedBefore }, limit) {
      let builder = db
        .from("games")
        .select("id")
        .eq("has_sexual_content", false)
        .or("box_art_url.not.is.null,cover_url.not.is.null")
        .or('esrb_rating.is.null,esrb_rating.not.in.("Mature","Adults Only")')
        .or("pegi_rating.is.null,pegi_rating.neq.18");
      if (hours) {
        builder = builder.gte("time_to_beat_sort", hours.from * 3600);
        if (hours.to) {
          builder = builder.lte("time_to_beat_sort", hours.to * 3600);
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
      ): Promise<{ rows: GameRowWithPlatforms[]; total: number }> => {
        /* Paged on ids alone, then read in full: PostgREST builds the links of
         every row it skips past, so page 400 built nearly ten thousand to
         show twenty-four. */
        const select = ["id"];
        if (excludeLoggedForUser) select.push("own_logs:game_logs()");

        const nothingElse =
          !closeIds &&
          !query.search &&
          query.trending === undefined &&
          !excludeLoggedForUser &&
          !query.releasedAfter &&
          !query.releasedBefore &&
          !query.forTeens;
        const linked = !!query.genre || !!query.platform || !!query.system;
        /* Only the few thousand games with a time to beat, so none of the
           catalogue's kept totals fit: counted outright, over their index. */
        const timed = query.sort === "shortest" || query.sort === "longest";
        const plain = nothingElse && !linked && !timed;
        const unfiltered =
          plain && query.sort !== "released" && query.sort !== "upcoming";
        const justReleased = plain && query.sort === "released";
        const justLinked = nothingElse && linked && !timed;
        const counted =
          query.count !== false && !unfiltered && !justReleased && !justLinked;

        let builder = db
          .from("games")
          .select(select.join(", "), counted ? { count: "exact" } : undefined);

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

        /* "Newest" means newest *released*: an announced game's date is a plan,
         not a release, and those would take the whole front of this sort. A
         caller's own releasedBefore still narrows it further, since both
         bounds apply. */
        if (query.sort === "released") {
          builder = builder.lte("release_date", today());
        }
        if (timed) {
          builder = builder.not("time_to_beat_sort", "is", null);
        }

        /* Log count is the default: this site's own figures should order it.
         IGDB's rating count sits underneath as a hidden second key, because
         almost nothing is logged yet and log_count alone leaves a hundred
         thousand rows of zero ordered by id. It isn't offered as a sort of its
         own — somebody else's popularity figure would read as ours. */
        const desc = { ascending: false, nullsFirst: false } as const;
        switch (query.sort) {
          case "title":
            builder = builder.order("title");
            break;
          case "released":
            builder = builder.order("release_date", desc);
            break;
          case "upcoming":
            builder = builder
              .gt("release_date", today())
              .order("release_date", { ascending: true });
            break;
          case "rating":
            /* Our ratings, not IGDB's. The count is a second key so one lone
             10.0 doesn't outrank a game fifty people settled at 9.2. */
            builder = builder
              .order("avg_rating", desc)
              .order("rating_count", desc);
            break;
          case "critic":
            builder = builder.order("critic_score", desc);
            break;
          case "shortest":
            builder = builder.order("time_to_beat_sort", { ascending: true });
            break;
          case "longest":
            builder = builder.order("time_to_beat_sort", { ascending: false });
            break;
          case "acclaimed":
            builder = builder
              .order("acclaim", desc)
              .order("critic_score", desc);
            break;
          default:
            // The trending set comes ranked from IGDB; keep its order.
            if (query.trending === true) {
              builder = builder.order("trending_rank", {
                ascending: true,
                nullsFirst: false,
              });
            }
            builder = builder
              .order("log_count", desc)
              .order("igdb_rating_count", desc);
        }

        /* The tiebreaker is not optional. Every sort key above collides, and
         Postgres gives no stable order among equal rows — so deep paging would
         show some rows twice and skip others. */
        const { data, error, count } = await builder
          .order("id")
          .range(first, last);
        // Shown as an empty page, but for how many there really are.
        if (error?.code === PAST_THE_END && first > 0) {
          const { total } = await run(closeIds, 0, 0, leaveOut);
          return { rows: [], total };
        }
        if (error) throw error;
        // the select string is built at runtime, so supabase-js cannot infer it
        const ids = ((data ?? []) as unknown as { id: number }[]).map(
          (row) => row.id,
        );
        const byId = new Map(
          (await readByIds(ids)).map((row) => [row.id, row]),
        );
        const rows = ids.flatMap((id) => byId.get(id) ?? []);
        /* A kept total can be minutes behind. A page that comes back short
         has found the real end, so it says where that is, or the last page
         in the pagination is past it and shows nothing. */
        const kept = async (total: Promise<number>) => {
          if (rows.length > 0 && rows.length < last - first + 1) {
            return first + rows.length;
          }
          // Nothing at all: the end is somewhere before this page.
          if (rows.length === 0) return Math.min(await total, first);
          return Math.max(await total, first + rows.length);
        };
        if (unfiltered && query.count !== false) {
          const total = await kept(
            showSexualContent ? totals.everything() : totals.familySafe(),
          );
          return { rows, total };
        }
        if (justReleased && query.count !== false) {
          const total = await kept(
            showSexualContent
              ? totals.releasedEverything()
              : totals.releasedFamilySafe(),
          );
          return { rows, total };
        }
        if (justLinked && query.count !== false) {
          const genres = query.genre ?? [];
          const systems = query.system ?? [];
          if (genres.length > 1 || systems.length > 1) {
            const total = await kept(
              linkedTotal("count_games_in_any", {
                p_platform: query.platform ?? null,
                p_systems: systems,
                p_genres: genres,
                p_include_sexual: !!showSexualContent,
                ...(query.sort === "released" && { p_released_until: today() }),
                ...(query.sort === "upcoming" && { p_released_after: today() }),
              }),
            );
            return { rows, total };
          }
          const window = {
            p_genre: genres[0] ?? null,
            p_include_sexual: !!showSexualContent,
            ...(query.sort === "released" && { p_released_until: today() }),
            ...(query.sort === "upcoming" && { p_released_after: today() }),
          };
          // A console is within its family, so it alone decides the count.
          const total = await kept(
            systems[0]
              ? linkedTotal("count_system_games", {
                  ...window,
                  p_system: systems[0],
                })
              : linkedTotal("count_linked_games", {
                  ...window,
                  p_platform: query.platform ?? null,
                }),
          );
          return { rows, total };
        }
        // Uncounted, the total is only what this page reached.
        return { rows, total: count ?? first + rows.length };
      };

      if (query.sort === "relevance" && query.search) {
        /* Ranked as search_games ranks: the closest titles first, the most
         played among equals. Its typo matches join only when the outright
         ones are thin, as below. The filters still apply, so the ranked
         ids go through the list and come back in rank order. */
        const { data: hits, error } = await db.rpc("search_games", {
          p_query: query.search,
          p_limit: RELEVANCE_DEPTH,
          p_include_sexual: showSexualContent ?? false,
        });
        if (error) throw error;
        const ranked = (hits ?? []) as { id: number; tier: number }[];
        const exact = ranked.filter((h) => h.tier < CLOSE_TIER);
        const kept = exact.length >= THIN_RESULTS ? exact : ranked;
        if (kept.length === 0) return { rows: [], total: 0 };
        const rank = new Map(kept.map((h, i) => [h.id, i]));
        const { rows } = await run(
          kept.map((h) => h.id),
          0,
          RELEVANCE_DEPTH - 1,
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

      const { data: hits, error } = await db.rpc("search_games", {
        p_query: query.search,
        p_limit: 50,
        p_include_sexual: showSexualContent ?? false,
      });
      if (error) throw error;
      const found = (hits ?? []) as { id: number; tier: number }[];
      const ids = found.map((h) => h.id);
      const named = found.filter((h) => h.tier === 0).map((h) => h.id);

      /* A game called exactly what was typed comes first, whatever the
         sort: "Hades" sorted by newest is still a search for Hades. */
      const search = async (closeIds?: number[]) => {
        if (named.length === 0) return run(closeIds);
        const first = await run(named, 0, named.length - 1);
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

      const result = await search();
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
      const { data: hits, error } = await db.rpc("search_games", {
        p_query: term,
        p_limit: limit,
        p_include_sexual: showSexualContent,
      });
      if (error) throw error;
      const ranked = (hits ?? []) as { id: number; tier: number }[];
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

    async count() {
      const { count, error } = await db
        .from("games")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      return count ?? 0;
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
