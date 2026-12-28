import {
  ONBOARDING_PAGE,
  type GameBackdrop,
  type MyProfile,
  type Onboarding,
  type OnboardingBackground,
  type OnboardingGames,
  type OnboardingGenre,
  type OnboardingList,
  type UpdateOnboardingInput,
} from "@playrates/shared";
import { AppError } from "../../lib/AppError.js";
import { memoFor } from "../../lib/memo.js";
import { toGame } from "../games/games.mapper.js";
import type { GamesRepository } from "../games/games.repository.js";
import { BuyError } from "../progress/progress.repository.js";
import type { OnboardingRepository } from "./onboarding.repository.js";

/** How long a page of a step's games is kept: they change once a day. */
const KEPT_MS = 60 * 60_000;
/** Past this, someone's own mix of genres is read each time. */
const PAGES_KEPT = 200;

const BACKGROUNDS = 6;
/** Whose pictures are looked at, one lookup each. */
const GAMES_LOOKED_AT = 6;

/** What setting the background takes, from the progress and profile sides. */
export interface OnboardingLook {
  backdrops(gameId: number): Promise<GameBackdrop[]>;
  owns(userId: string, url: string): Promise<boolean>;
  /** The free one, once. */
  grantFree(userId: string): Promise<unknown>;
  buy(userId: string, gameId: number, url: string): Promise<unknown>;
  wear(userId: string, gameId: number, url: string): Promise<MyProfile>;
}

export const createOnboardingService = (
  repo: OnboardingRepository,
  games: Pick<GamesRepository, "findByIds">,
  look: OnboardingLook,
) => {
  const read = async (
    list: OnboardingList,
    genres: OnboardingGenre[],
    page: number,
  ): Promise<OnboardingGames> => {
    // One over, to say whether there are more.
    const found = await repo.games(
      list,
      genres,
      (page - 1) * ONBOARDING_PAGE,
      ONBOARDING_PAGE + 1,
    );
    const shown = found.slice(0, ONBOARDING_PAGE);
    const rows = new Map(
      (await games.findByIds(shown.map((f) => f.gameId))).map((r) => [r.id, r]),
    );
    return {
      data: shown.flatMap(({ gameId, kind }) => {
        const row = rows.get(gameId);
        return row ? [{ ...toGame(row), kind }] : [];
      }),
      more: found.length > ONBOARDING_PAGE,
    };
  };
  const pages = new Map<string, () => Promise<OnboardingGames>>();

  const offered = async (userId: string): Promise<OnboardingBackground[]> => {
    const [theirs, known] = await Promise.all([
      repo.loggedGameIds(userId, GAMES_LOOKED_AT),
      repo.games("played", [], 0, BACKGROUNDS),
    ]);
    // Games everyone knows only make up the numbers.
    const from = [...new Set([...theirs, ...known.map((g) => g.gameId)])];
    const rows = new Map(
      (await games.findByIds(from)).map((row) => [row.id, row]),
    );
    const each = await Promise.all(
      from.flatMap((id) => {
        const row = rows.get(id);
        if (!row || row.has_sexual_content) return [];
        // One slow picture shouldn't cost them the rest.
        const banner = row.banner_url
          ? [{ url: row.banner_url, thumbUrl: row.banner_url }]
          : [];
        if (!theirs.includes(id)) {
          return Promise.resolve(
            banner.map((p) => ({ gameId: id, title: row.title, ...p })),
          );
        }
        return look
          .backdrops(id)
          .catch((): GameBackdrop[] => [])
          .then((pictures) =>
            pictures.map((p) => ({ gameId: id, title: row.title, ...p })),
          );
      }),
    );
    // Each game's best, then each one's next, until there are six.
    const own = each.filter((p) => p[0] && theirs.includes(p[0].gameId));
    const rest = each.filter((p) => p[0] && !theirs.includes(p[0].gameId));
    const found: OnboardingBackground[] = [];
    for (let n = 0; found.length < BACKGROUNDS; n++) {
      const row = own.flatMap((pictures) => pictures[n] ?? []);
      if (row.length === 0) break;
      found.push(...row);
    }
    return [...found, ...rest.flat()].slice(0, BACKGROUNDS);
  };

  return {
    async mine(userId: string): Promise<Onboarding> {
      return (
        (await repo.find(userId)) ?? { aim: null, step: "question", genres: [] }
      );
    },

    save: (userId: string, input: UpdateOnboardingInput): Promise<Onboarding> =>
      repo.save(userId, input),

    /** The same for everyone, so kept in memory as well as by the CDN: a new
     *  member's first screens shouldn't wait on the database at all. */
    games(
      list: OnboardingList,
      genres: OnboardingGenre[],
      page: number,
    ): Promise<OnboardingGames> {
      const wanted = list === "wishlist" ? genres : [];
      const key = [list, page, ...wanted].join();
      const kept = pages.get(key);
      if (kept) return kept();
      const load = memoFor(KEPT_MS, () => read(list, wanted, page));
      if (pages.size < PAGES_KEPT) pages.set(key, load);
      return load();
    },

    refreshGames: () => repo.refreshGames(),

    backgrounds: offered,

    /** Their first background, free, out of the ones they were offered. */
    async chooseBackground(
      userId: string,
      { gameId, url }: { gameId: number; url: string },
    ): Promise<MyProfile> {
      const choice = (await offered(userId)).find(
        (b) => b.gameId === gameId && b.url === url,
      );
      if (!choice) {
        throw AppError.validation("That picture isn’t one of yours to pick");
      }
      if (!(await look.owns(userId, url))) {
        await look.grantFree(userId);
        try {
          await look.buy(userId, gameId, url);
        } catch (error) {
          // Their free one is spent and they haven't the tokens for another.
          if (error instanceof BuyError) {
            throw AppError.conflict(
              "insufficient_tokens",
              "You’ve already had your free background",
            );
          }
          throw error;
        }
      }
      return look.wear(userId, gameId, url);
    },
  };
};

export type OnboardingService = ReturnType<typeof createOnboardingService>;
