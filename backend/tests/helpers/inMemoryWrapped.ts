import { WRAPPED_MIN_GAMES } from "@playrates/shared";
import type { WrappedRepository } from "../../src/modules/wrapped/wrapped.repository.js";
import {
  toSiteWrapped,
  toWrappedFigures,
  type WrappedGameRow,
  type WrappedRow,
} from "../../src/modules/wrapped/wrapped.mapper.js";
import type { GameLogRow } from "../../src/types/database.types.js";
import type { InMemoryState } from "./inMemoryRepos.js";

const isIn = (year: number, date: string | null) =>
  date !== null && Number(date.slice(0, 4)) === year;

/** public.wrapped_played_on: a log's day in the year, or null when it was
 *  neither started nor finished in it. */
const playedOn = (log: GameLogRow, year: number) =>
  isIn(year, log.finish_date)
    ? log.finish_date
    : isIn(year, log.start_date)
      ? log.start_date
      : null;

/** public.wrapped_logged_on: the day an undated, played log was made, or
 *  null when that wasn't in the year. */
const loggedOn = (log: GameLogRow, year: number) =>
  (log.status === "played" || log.status === "playing") &&
  log.start_date === null &&
  log.finish_date === null &&
  isIn(year, log.created_at)
    ? log.created_at.slice(0, 10)
    : null;

const isFinished = (log: GameLogRow, year: number) =>
  (log.played_status === "finished" || log.played_status === "mastered") &&
  (log.finish_date === null || isIn(year, log.finish_date));

const monthOf = (log: GameLogRow, year: number) =>
  Number((playedOn(log, year) ?? loggedOn(log, year))!.slice(5, 7));

/** Ties go the way the SQL sends them. */
const byTitle = (a: { title: string }, b: { title: string }) =>
  a.title < b.title ? -1 : a.title > b.title ? 1 : 0;

/**
 * public.user_wrapped over plain arrays, so the service and the routes are
 * tested against what the SQL works out.
 */
export const createInMemoryWrapped = (
  state: InMemoryState,
): WrappedRepository => {
  const visible = (includeSexual: boolean) =>
    state.gameLogs.filter((log) => {
      const game = state.games.find((g) => g.id === log.game_id);
      return game !== undefined && (includeSexual || !game.has_sexual_content);
    });

  const inYear = (year: number, includeSexual: boolean) =>
    visible(includeSexual).filter((log) => playedOn(log, year) !== null);

  /** A member's year: by dates or, with too few dated for a Wrapped, the
   *  undated games they logged in it as well. */
  const yearOf = (userId: string, year: number, includeSexual: boolean) => {
    const mine = visible(includeSexual).filter((l) => l.user_id === userId);
    const dated = mine.filter((l) => playedOn(l, year) !== null);
    return new Set(dated.map((l) => l.game_id)).size >= WRAPPED_MIN_GAMES
      ? { logs: dated, byLogged: false }
      : {
          logs: mine.filter(
            (l) => (playedOn(l, year) ?? loggedOn(l, year)) !== null,
          ),
          byLogged: true,
        };
  };

  const gameRow = (id: number): WrappedGameRow => {
    const g = state.games.find((row) => row.id === id)!;
    return {
      id,
      title: g.title,
      cover_url: g.cover_url,
      box_art_url: g.box_art_url,
    };
  };

  return {
    async forYear(userId, year, includeSexual) {
      const everyoneLogs = inYear(year, includeSexual);
      const { logs, byLogged } = yearOf(userId, year, includeSexual);

      const perGame = [...new Set(logs.map((l) => l.game_id))].map((id) => {
        const mine = logs.filter((l) => l.game_id === id);
        const rated = mine.filter((l) => l.rating !== null);
        const timed = mine.filter((l) => l.hours_played !== null);
        return {
          ...gameRow(id),
          rating:
            rated.length === 0
              ? null
              : rated.reduce((sum, l) => sum + Number(l.rating), 0) /
                rated.length,
          hours:
            timed.length === 0
              ? null
              : timed.reduce((sum, l) => sum + Number(l.hours_played), 0),
          finished: mine.some((l) => isFinished(l, year)),
        };
      });

      const months = Array.from(
        { length: 12 },
        (_, m) =>
          new Set(
            logs
              .filter((l) => monthOf(l, year) === m + 1)
              .map((l) => l.game_id),
          ).size,
      );
      const most = Math.max(...months);
      const hours = perGame.reduce((sum, g) => sum + (g.hours ?? 0), 0);

      const countBy = (keys: [string, number][]) => {
        const counts = new Map<string, Set<number>>();
        for (const [key, gameId] of keys) {
          counts.set(key, (counts.get(key) ?? new Set()).add(gameId));
        }
        return [...counts].map(([key, games]) => ({ key, games: games.size }));
      };

      const platforms = countBy(
        logs.flatMap((l) =>
          l.system_slug ? [[l.system_slug, l.game_id] as [string, number]] : [],
        ),
      ).flatMap(({ key, games }) => {
        const s = state.platformSystems.find((row) => row.slug === key);
        return s ? [{ s, games }] : [];
      });
      platforms.sort(
        (a, b) =>
          b.games - a.games ||
          a.s.sort_order - b.s.sort_order ||
          a.s.display_name.localeCompare(b.s.display_name),
      );

      const genres = countBy(
        state.gameGenres
          .filter((gg) => perGame.some((g) => g.id === gg.game_id))
          .map((gg) => [gg.genre_slug, gg.game_id] as [string, number]),
      ).flatMap(({ key, games }) => {
        const genre = state.genres.find((row) => row.slug === key);
        return genre ? [{ genre, games }] : [];
      });
      genres.sort(
        (a, b) =>
          b.games - a.games ||
          byTitle({ title: a.genre.name }, { title: b.genre.name }),
      );

      const finishes = logs
        .filter((l) => isFinished(l, year) && l.finish_date !== null)
        .map((l) => ({
          ...gameRow(l.game_id),
          on: l.finish_date!,
          started_on: l.start_date,
        }));
      const firstFinished = [...finishes].sort(
        (a, b) => a.on.localeCompare(b.on) || byTitle(a, b),
      )[0];
      const lastFinished = [...finishes].sort(
        (a, b) => b.on.localeCompare(a.on) || byTitle(a, b),
      )[0];

      const starts = logs
        .filter(
          (l) =>
            l.start_date !== null && Number(l.start_date.slice(0, 4)) === year,
        )
        .map((l) => ({ ...gameRow(l.game_id), started_on: l.start_date! }));
      const byStart = (dir: 1 | -1) =>
        [...starts].sort(
          (a, b) =>
            dir * a.started_on.localeCompare(b.started_on) || byTitle(a, b),
        )[0];
      const firstStarted = byStart(1);
      const lastStarted = byStart(-1);

      const totals = new Map<string, number>();
      for (const l of everyoneLogs) {
        totals.set(
          l.user_id,
          (totals.get(l.user_id) ?? 0) + Number(l.hours_played ?? 0),
        );
      }
      const compared = [...totals.values()].filter((h) => h > 0);

      const longest = perGame
        .filter((g) => (g.hours ?? 0) > 0)
        .sort((a, b) => b.hours! - a.hours! || byTitle(a, b))[0];

      const row: WrappedRow = {
        gamesLogged: perGame.length,
        gamesFinished: perGame.filter((g) => g.finished).length,
        hoursPlayed: hours,
        months,
        busiestMonth: most > 0 && !byLogged ? months.indexOf(most) + 1 : null,
        topRated: perGame
          .filter((g) => g.rating !== null)
          .sort(
            (a, b) =>
              b.rating! - a.rating! ||
              (b.hours ?? -1) - (a.hours ?? -1) ||
              byTitle(a, b),
          )
          .slice(0, 5)
          .map((g) => ({
            id: g.id,
            title: g.title,
            cover_url: g.cover_url,
            box_art_url: g.box_art_url,
            rating: Math.round(g.rating! * 100) / 100,
          })),
        topPlatform: platforms[0]
          ? {
              slug: platforms[0].s.slug,
              name: platforms[0].s.display_name,
              games: platforms[0].games,
            }
          : null,
        topGenre: genres[0]
          ? {
              slug: genres[0].genre.slug,
              name: genres[0].genre.name,
              games: genres[0].games,
            }
          : null,
        longest: longest
          ? {
              id: longest.id,
              title: longest.title,
              cover_url: longest.cover_url,
              box_art_url: longest.box_art_url,
              hours: longest.hours!,
            }
          : null,
        firstFinished: firstFinished
          ? {
              ...gameRow(firstFinished.id),
              started_on: firstFinished.started_on,
              finished_on: firstFinished.on,
            }
          : null,
        lastFinished: lastFinished
          ? {
              ...gameRow(lastFinished.id),
              started_on: lastFinished.started_on,
              finished_on: lastFinished.on,
            }
          : null,
        firstStarted: firstStarted
          ? { ...firstStarted, finished_on: null }
          : null,
        lastStarted: lastStarted ? { ...lastStarted, finished_on: null } : null,
        hoursBeat:
          hours > 0 && !byLogged
            ? Math.floor(
                (100 * compared.filter((h) => h < hours).length) /
                  compared.length,
              )
            : null,
        hoursCompared: compared.length,
        played: [...perGame]
          .sort(
            (a, b) =>
              (b.hours ?? -1) - (a.hours ?? -1) ||
              (b.rating ?? -1) - (a.rating ?? -1) ||
              byTitle(a, b),
          )
          .slice(0, 200)
          .map((g) => {
            const mine = logs.filter((l) => l.game_id === g.id);
            return {
              ...gameRow(g.id),
              hours: g.hours,
              rating:
                g.rating === null ? null : Math.round(g.rating * 100) / 100,
              finished: g.finished,
              months: [...new Set(mine.map((l) => monthOf(l, year)))].sort(
                (a, b) => a - b,
              ),
              systems: [
                ...new Set(
                  mine.flatMap((l) => (l.system_slug ? [l.system_slug] : [])),
                ),
              ].sort(),
              genres: state.gameGenres
                .filter((gg) => gg.game_id === g.id)
                .map((gg) => gg.genre_slug)
                .sort(),
            };
          }),
      };
      return toWrappedFigures(row);
    },

    async isShared(userId, year) {
      return state.wrappedShares.some(
        (s) => s.user_id === userId && s.year === year,
      );
    },

    async setShared(user_id, year, shared) {
      state.wrappedShares = state.wrappedShares.filter(
        (s) => s.user_id !== user_id || s.year !== year,
      );
      if (shared) state.wrappedShares.push({ user_id, year });
    },

    async openedOwn(year) {
      return [
        ...new Set(
          state.activityEvents.flatMap((e) =>
            e.kind === "wrapped_opened" &&
            e.actor_id === e.subject_id &&
            (e.data as { year?: number }).year === year
              ? (e.actor_id ?? [])
              : [],
          ),
        ),
      ];
    },

    async readyMembers(year, since, minGames) {
      return state.profiles
        .filter(
          (p) =>
            p.last_seen_at >= since &&
            new Set(
              yearOf(p.id, year, p.show_sexual_content).logs.map(
                (l) => l.game_id,
              ),
            ).size >= minGames,
        )
        .map((p) => p.id)
        .sort();
    },

    async siteYear(year) {
      const logs = inYear(year, false).filter(
        (l) => l.status === "played" || l.status === "playing",
      );
      const pairs = (rows: GameLogRow[]) =>
        new Set(rows.map((l) => `${l.user_id}:${l.game_id}`)).size;
      const playedBy = new Map<number, Set<string>>();
      for (const l of logs) {
        playedBy.set(
          l.game_id,
          (playedBy.get(l.game_id) ?? new Set()).add(l.user_id),
        );
      }
      const [top] = [...playedBy.entries()]
        .map(([id, users]) => ({ ...gameRow(id), members: users.size }))
        .sort((a, b) => b.members - a.members || byTitle(a, b));
      return toSiteWrapped({
        members: new Set(logs.map((l) => l.user_id)).size,
        totalMembers: state.profiles.length,
        gamesPlayed: pairs(logs),
        gamesFinished: pairs(logs.filter((l) => isFinished(l, year))),
        hoursPlayed: logs.reduce((sum, l) => sum + (l.hours_played ?? 0), 0),
        months: Array.from({ length: 12 }, (_, m) =>
          pairs(logs.filter((l) => monthOf(l, year) === m + 1)),
        ),
        topGame: top ?? null,
      });
    },
  };
};
