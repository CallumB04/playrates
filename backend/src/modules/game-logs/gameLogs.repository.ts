import { allPages } from "../../lib/allPages.js";
import { likeTerm } from "../../lib/likeTerm.js";
import type {
  GameLogSort,
  PlayedStatusFilter,
  SortDirection,
} from "@playrates/shared";
import type { Db } from "../../config/supabase.js";
import type {
  GameLogRow,
  UserLogStatsRow,
} from "../../types/database.types.js";
import { AppError } from "../../lib/AppError.js";
import type { GameLogRowWithGame } from "./gameLogs.mapper.js";

const SELECT_WITH_GAME = "*, game:games(*, game_platforms(platform_slug))";

/** Postgres' unique_violation. */
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

// PostgREST stops at 1000 rows a request; a long-time user can pass that.
const PAGE = 1000;

/** game_logs_user_game_system_unique: this console, or a second log with no
 *  console, is already logged for this game. */
const platformTaken = () =>
  AppError.conflict(
    "platform_taken",
    "You’ve already logged this game on that platform",
  );

/**
 * The column each sort orders by. Three live on the game rather than the log,
 * and PostgREST spells ordering a row by its embedded to-one as `game(col)`.
 */
const SORT_COLUMNS: Record<GameLogSort, string> = {
  rating: "rating",
  gameRating: "game(avg_rating)",
  critic: "game(critic_score)",
  /* When it was played, not when the row was last written — editing an old
     log should not move it to the top of the shelf. */
  played: "last_played",
  title: "game(title)",
  released: "game(release_date)",
  completion: "completion",
  hoursPlayed: "hours_played",
  hoursToBeat: "hours_to_beat",
  added: "created_at",
  // A log has one ending, and its column sorts alphabetically, so this list,
  // which predates the sort and no client asks it of, keeps to the rating.
  ending: "rating",
  hype: "hype",
  gameTimeToBeat: "game(time_to_beat_normally)",
};

/** The same orderings over game_log_rollups, a row per game: the mean
 *  rating, the latest play, the best completion, the total hours, the
 *  quickest beat, the first log, the best ending and the most hype. */
const ROLLUP_SORT_COLUMNS: Record<GameLogSort, string> = {
  rating: "rating",
  gameRating: "game_avg_rating",
  critic: "game_critic_score",
  played: "last_played",
  title: "game_title",
  released: "game_release_date",
  completion: "completion",
  hoursPlayed: "hours_played",
  hoursToBeat: "hours_to_beat",
  added: "first_added_at",
  ending: "ending_rank",
  hype: "hype",
  gameTimeToBeat: "game_time_to_beat",
};

/** What a shelf is filtered and ordered by. Bundled rather than threaded
 *  through three layers as loose arguments. */
export interface ShelfQuery {
  status?: string;
  /** Only meaningful on the played shelf, where substatuses live. Any of
   *  them. */
  playedStatus?: PlayedStatusFilter[];
  sort: GameLogSort;
  direction: SortDirection;
  /** Narrows to games whose title has this in it. */
  q?: string;
  /** Narrows to games with a log on the shelf's status for any of these
   *  consoles. */
  system?: string[];
  /** Narrows to games in any of these genres, by slug. */
  genre?: string[];
  /** Narrows to games this other member has logged too, in any status. */
  common?: { viewerId: string };
}

export interface GameLogsRepository {
  /** One row per log. Kept for clients from before logs were per console. */
  listByUser(
    userId: string,
    query: ShelfQuery,
    from: number,
    to: number,
  ): Promise<{ rows: GameLogRowWithGame[]; total: number }>;
  /** A page of games: a game sits on every shelf one of its logs is on. */
  shelfByUser(
    userId: string,
    query: ShelfQuery,
    from: number,
    to: number,
  ): Promise<{ gameIds: number[]; total: number }>;
  /** Their wishlisted games' ids, in the order they put them. */
  wishlistGameIds(userId: string): Promise<number[]>;
  /** Rewrites their wishlist order, in one statement. */
  setWishlistOrder(userId: string, gameIds: number[]): Promise<void>;
  /** The consoles on one of their shelves, each once. */
  shelfConsoles(userId: string, status: string): Promise<string[]>;
  /** The genres of the games on one of their shelves, as slugs, each once. */
  shelfGenres(userId: string, status: string): Promise<string[]>;
  /** Each game's genres, as slugs; a game with none is left out. */
  genresOf(gameIds: number[]): Promise<Map<number, string[]>>;
  /** The user's log, or null if it is not theirs. */
  findOwn(userId: string, logId: number): Promise<GameLogRowWithGame | null>;
  /** Oldest first, so the consoles keep the order they were logged in. */
  listByUserAndGame(
    userId: string,
    gameId: number,
  ): Promise<GameLogRowWithGame[]>;
  listByUserAndGames(
    userId: string,
    gameIds: number[],
  ): Promise<GameLogRowWithGame[]>;
  create(
    userId: string,
    gameId: number,
    patch: Partial<GameLogRow>,
  ): Promise<GameLogRowWithGame>;
  /** Many new logs in one statement, as an import makes them. How many. */
  createMany(
    userId: string,
    logs: { gameId: number; patch: Partial<GameLogRow> }[],
  ): Promise<number>;
  update(id: number, patch: Partial<GameLogRow>): Promise<GameLogRowWithGame>;
  remove(id: number): Promise<void>;
  count(): Promise<number>;
  /** Every log a user holds, without the embedded game. */
  summariesByUser(userId: string): Promise<GameLogSummaryRow[]>;
  /** Totals across a user's whole shelf, optionally within one year. */
  statsByUser(userId: string, year?: number): Promise<UserLogStats>;
}

export interface GameLogSummaryRow {
  id: number;
  game_id: number;
  system_slug: string | null;
  status: string;
  played_status: string | null;
  rating: number | null;
  hype: number | null;
}

export interface UserLogStats {
  logCount: number;
  gameCount: number;
  /** Games with a log in each status. */
  byStatus: Record<string, number>;
  hoursPlayed: number;
  averageRating: number | null;
  ratingCount: number;
}

export const createGameLogsRepository = (db: Db): GameLogsRepository => ({
  async listByUser(userId, query, from, to) {
    let builder = db
      .from("game_logs")
      .select(SELECT_WITH_GAME, { count: "exact" })
      .eq("user_id", userId);

    if (query.status) builder = builder.eq("status", query.status);

    // The per-log list, kept for older clients, takes one ending.
    const ended = query.playedStatus?.[0];
    if (ended === "none") {
      builder = builder.is("played_status", null);
    } else if (ended) {
      builder = builder.eq("played_status", ended);
    }

    const { data, error, count } = await builder
      .order(SORT_COLUMNS[query.sort], {
        ascending: query.direction === "asc",
        /* A log with nothing to sort on goes last either way. Reversing the
           direction should not float the blanks to the top. */
        nullsFirst: false,
      })
      // Ties are common — unrated shelves sort entirely on the tiebreaker.
      .order("id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    return { rows: (data ?? []) as GameLogRowWithGame[], total: count ?? 0 };
  },

  async shelfByUser(userId, query, from, to) {
    /* The rollups carry no title, so a search finds its games through the
       logs first, as the community list does through its messages. */
    let matched: number[] | undefined;
    if (query.q) {
      const { data, error } = await db
        .from("game_logs")
        .select("game_id, games!inner(title)")
        .eq("user_id", userId)
        .ilike("games.title", likeTerm(query.q));
      if (error) throw error;
      matched = [
        ...new Set(
          ((data ?? []) as { game_id: number }[]).map((r) => r.game_id),
        ),
      ];
      if (matched.length === 0) return { gameIds: [], total: 0 };
    }

    // A console is one log's, so it is found through the logs too, and only
    // the ones on this shelf: a game played on one console and wished for
    // on another is on the wishlist for the second alone.
    if (query.system) {
      let logs = db
        .from("game_logs")
        .select("game_id")
        .eq("user_id", userId)
        .in("system_slug", query.system);
      if (query.status) logs = logs.eq("status", query.status);
      const { data, error } = await logs;
      if (error) throw error;
      const onConsole = new Set(
        ((data ?? []) as { game_id: number }[]).map((r) => r.game_id),
      );
      matched = (matched ?? [...onConsole]).filter((id) => onConsole.has(id));
      if (matched.length === 0) return { gameIds: [], total: 0 };
    }

    if (query.genre) {
      const genre = query.genre;
      const rows = await allPages(async (from, to) => {
        const { data, error } = await db
          .from("game_logs")
          .select("game_id, games!inner(game_genres!inner(genre_slug))")
          .eq("user_id", userId)
          .in("games.game_genres.genre_slug", genre)
          .order("id")
          .range(from, to);
        if (error) throw error;
        return (data ?? []) as { game_id: number }[];
      });
      const inGenre = new Set(rows.map((r) => r.game_id));
      matched = (matched ?? [...inGenre]).filter((id) => inGenre.has(id));
      if (matched.length === 0) return { gameIds: [], total: 0 };
    }

    // Any log of theirs counts, wishlist included.
    if (query.common) {
      const viewerId = query.common.viewerId;
      const rows = await allPages(async (from, to) => {
        const { data, error } = await db
          .from("game_logs")
          .select("game_id")
          .eq("user_id", viewerId)
          .order("id")
          .range(from, to);
        if (error) throw error;
        return (data ?? []) as { game_id: number }[];
      });
      const viewers = new Set(rows.map((r) => r.game_id));
      matched = (matched ?? [...viewers]).filter((id) => viewers.has(id));
      if (matched.length === 0) return { gameIds: [], total: 0 };
    }

    let builder = db
      .from("game_log_rollups")
      .select("game_id", { count: "exact" })
      .eq("user_id", userId);

    if (matched) builder = builder.in("game_id", matched);
    if (query.status) builder = builder.contains("statuses", [query.status]);
    if (query.playedStatus) {
      builder = builder.overlaps("played_endings", query.playedStatus);
    }

    const { data, error, count } = await builder
      .order(ROLLUP_SORT_COLUMNS[query.sort], {
        ascending: query.direction === "asc",
        nullsFirst: false,
      })
      .order("latest_log_id", { ascending: false })
      .range(from, to);
    if (error) throw error;
    return {
      gameIds: ((data ?? []) as { game_id: number }[]).map((r) => r.game_id),
      total: count ?? 0,
    };
  },

  async wishlistGameIds(userId) {
    const rows = await allPages(async (from, to) => {
      const { data, error } = await db
        .from("wishlist_ranks")
        .select("game_id")
        .eq("user_id", userId)
        .order("position")
        .order("created_at")
        .order("game_id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as { game_id: number }[];
    });
    return rows.map((r) => r.game_id);
  },

  async setWishlistOrder(userId, gameIds) {
    const { error } = await db.rpc("set_wishlist_order", {
      p_user_id: userId,
      p_game_ids: gameIds,
    });
    if (error) throw error;
  },

  async shelfConsoles(userId, status) {
    const { data, error } = await db
      .from("game_logs")
      .select("system_slug")
      .eq("user_id", userId)
      .eq("status", status)
      .not("system_slug", "is", null);
    if (error) throw error;
    return [
      ...new Set(
        ((data ?? []) as { system_slug: string }[]).map((r) => r.system_slug),
      ),
    ].sort();
  },

  async shelfGenres(userId, status) {
    const rows = await allPages(async (from, to) => {
      const { data, error } = await db
        .from("game_logs")
        .select("games!inner(game_genres(genre_slug))")
        .eq("user_id", userId)
        .eq("status", status)
        .order("id")
        .range(from, to);
      if (error) throw error;
      return (data ?? []) as unknown as {
        games: { game_genres: { genre_slug: string }[] };
      }[];
    });
    return [
      ...new Set(
        rows.flatMap((r) => r.games.game_genres.map((g) => g.genre_slug)),
      ),
    ].sort();
  },

  async genresOf(gameIds) {
    const byGame = new Map<number, string[]>();
    // In slices, so the list of ids stays well inside a URL.
    for (let i = 0; i < gameIds.length; i += 200) {
      const { data, error } = await db
        .from("game_genres")
        .select("game_id, genre_slug")
        .in("game_id", gameIds.slice(i, i + 200));
      if (error) throw error;
      for (const row of (data ?? []) as {
        game_id: number;
        genre_slug: string;
      }[]) {
        byGame.set(row.game_id, [
          ...(byGame.get(row.game_id) ?? []),
          row.genre_slug,
        ]);
      }
    }
    return byGame;
  },

  async findOwn(userId, logId) {
    const { data, error } = await db
      .from("game_logs")
      .select(SELECT_WITH_GAME)
      .eq("id", logId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    return (data as GameLogRowWithGame | null) ?? null;
  },

  async listByUserAndGame(userId, gameId) {
    return this.listByUserAndGames(userId, [gameId]);
  },

  async listByUserAndGames(userId, gameIds) {
    const rows: GameLogRowWithGame[] = [];
    // In slices, so the list of ids stays well inside a URL.
    for (let i = 0; i < gameIds.length; i += 200) {
      const { data, error } = await db
        .from("game_logs")
        .select(SELECT_WITH_GAME)
        .eq("user_id", userId)
        .in("game_id", gameIds.slice(i, i + 200))
        .order("created_at")
        .order("id");
      if (error) throw error;
      rows.push(...((data ?? []) as GameLogRowWithGame[]));
    }
    // Each slice comes sorted; more than one has to be put in order again.
    return gameIds.length <= 200
      ? rows
      : rows.sort(
          (a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id,
        );
  },

  async create(userId, gameId, patch) {
    const { data, error } = await db
      .from("game_logs")
      .insert({ ...patch, user_id: userId, game_id: gameId })
      .select(SELECT_WITH_GAME)
      .single();
    if (error?.code === UNIQUE_VIOLATION) throw platformTaken();
    if (error) throw error;
    return data as GameLogRowWithGame;
  },

  async createMany(userId, logs) {
    if (logs.length === 0) return 0;
    const { error, count } = await db.from("game_logs").insert(
      logs.map(({ gameId, patch }) => ({
        ...patch,
        user_id: userId,
        game_id: gameId,
      })),
      { count: "exact" },
    );
    if (error?.code === UNIQUE_VIOLATION) throw platformTaken();
    if (error?.code === FOREIGN_KEY_VIOLATION) {
      throw AppError.validation("Some of those games aren’t in the catalogue");
    }
    if (error) throw error;
    return count ?? logs.length;
  },

  async update(id, patch) {
    const { data, error } = await db
      .from("game_logs")
      .update(patch)
      .eq("id", id)
      .select(SELECT_WITH_GAME)
      .single();
    if (error?.code === UNIQUE_VIOLATION) throw platformTaken();
    if (error) throw error;
    return data as GameLogRowWithGame;
  },

  async remove(id) {
    const { error } = await db.from("game_logs").delete().eq("id", id);
    if (error) throw error;
  },

  async count() {
    const { count, error } = await db
      .from("game_logs")
      .select("id", { count: "exact", head: true });
    if (error) throw error;
    return count ?? 0;
  },

  /* Narrow columns rather than the paginated list. Callers only ask "have I
     logged this, and how", which a page can't answer. Paged past PostgREST's
     row cap, as a long-time user can hold more logs than one request returns. */
  async summariesByUser(userId) {
    const rows: GameLogSummaryRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db
        .from("game_logs")
        .select("id, game_id, system_slug, status, played_status, rating, hype")
        .eq("user_id", userId)
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw error;
      rows.push(...((data ?? []) as GameLogSummaryRow[]));
      if ((data ?? []).length < PAGE) return rows;
    }
  },

  async statsByUser(userId, year) {
    const { data, error } = await db
      .rpc("user_log_stats", { p_user_id: userId, p_year: year ?? null })
      .single();
    if (error) throw error;
    const row = data as UserLogStatsRow;
    const rating =
      row.average_rating === null ? null : Number(row.average_rating);

    return {
      logCount: row.log_count,
      gameCount: row.game_count,
      byStatus: {
        played: row.played,
        playing: row.playing,
        backlog: row.backlog,
        wishlist: row.wishlist,
      },
      hoursPlayed: Math.round(Number(row.hours_played ?? 0) * 10) / 10,
      averageRating: rating === null ? null : Math.round(rating * 100) / 100,
      ratingCount: row.rated_games,
    };
  },
});
