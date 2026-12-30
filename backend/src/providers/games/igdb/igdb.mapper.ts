import type { GameBackdrop, ReleasePrecision } from "@playrates/shared";
import type { AltCover, ExternalGame } from "../GamesProvider.js";
import { isSexualContent } from "../explicitContent.js";
import { IGDB_PC, IGDB_SYSTEMS, SYSTEM_FAMILY } from "./igdb.platforms.js";

/** A game as the fields in igdb.provider.ts ask for it. Every expanded
 *  field is optional: IGDB leaves out what it doesn't have. */
export interface IgdbGame {
  id: number;
  name: string;
  slug: string;
  summary?: string;
  storyline?: string;
  /** Unix seconds. */
  first_release_date?: number;
  /** Each platform's and region's release. date_format: 0 a day, 1 a
   *  month, 2 a year, 3 to 6 a quarter, 7 still to be announced. */
  release_dates?: { date?: number; date_format?: number }[];
  cover?: { image_id: string };
  artworks?: { image_id: string }[];
  screenshots?: { image_id: string }[];
  platforms?: number[];
  genres?: { slug: string; name: string }[];
  themes?: number[];
  game_modes?: number[];
  involved_companies?: {
    company?: { name: string };
    developer?: boolean;
    publisher?: boolean;
  }[];
  websites?: { url: string; type?: number }[];
  external_games?: { external_game_source?: number; uid?: string }[];
  age_ratings?: {
    organization?: number;
    rating_category?: { rating?: string };
  }[];
  /** Professional reviews, averaged. 0-100. */
  aggregated_rating?: number;
  /** Everyone who has rated it, critics and players. */
  total_rating_count?: number;
  similar_games?: number[];
  collections?: { id: number; name: string }[];
  franchises?: { id: number; name: string }[];
  game_localizations?: {
    cover?: { image_id: string };
    region?: { name: string };
  }[];
  /** IGDB's comment says what each is: "Acronym", "Russian title". */
  alternative_names?: { name: string; comment?: string }[];
}

/** How many other covers a game keeps, so a page shows a few, not forty. */
export const MAX_ALT_COVERS = 4;

const IMAGE_BASE = "https://images.igdb.com/igdb/image/upload";

export const igdbImage = (imageId: string, size: string): string =>
  `${IMAGE_BASE}/t_${size}/${imageId}.jpg`;

const EROTIC_THEME = 42;
const OFFICIAL_WEBSITE = 1;
export const STEAM_SOURCE = 1;
const ESRB = 1;
const PEGI = 2;

/** ESRB's short forms, as the game page has always written them. */
const ESRB_WORDS: Record<string, string> = {
  RP: "Rating Pending",
  EC: "Early Childhood",
  E: "Everyone",
  E10: "Everyone 10+",
  T: "Teen",
  M: "Mature",
  AO: "Adults Only",
};

const esrbRating = (game: IgdbGame): string | null => {
  const rating = game.age_ratings?.find((r) => r.organization === ESRB)
    ?.rating_category?.rating;
  if (!rating) return null;
  return ESRB_WORDS[rating.toUpperCase().replace(/\+$/, "")] ?? null;
};

/** PEGI's age, as a number, from IGDB's words or digits for it. */
const PEGI_AGES: Record<string, string> = {
  THREE: "3",
  SEVEN: "7",
  TWELVE: "12",
  SIXTEEN: "16",
  EIGHTEEN: "18",
};

/** IGDB's ids for how a game is played. */
const SINGLE_PLAYER = 1;
const ONLINE_ONLY = [5, 6]; // MMO and battle royale, played alone or not

/** Whether it can be played alone and isn't an MMO or a battle royale, so a
 *  game with a co-op or versus mode still counts. Null where IGDB doesn't say. */
const singlePlayer = ({ game_modes: modes }: IgdbGame): boolean | null =>
  modes?.length
    ? modes.includes(SINGLE_PLAYER) &&
      !modes.some((mode) => ONLINE_ONLY.includes(mode))
    : null;

const pegiRating = (game: IgdbGame): string | null => {
  const rating = game.age_ratings?.find((r) => r.organization === PEGI)
    ?.rating_category?.rating;
  if (!rating) return null;
  const key = rating.toUpperCase().replace(/^PEGI\s*/, "");
  if (PEGI_AGES[key]) return PEGI_AGES[key]!;
  return Object.values(PEGI_AGES).includes(key) ? key : null;
};

/** A PC game sold on Steam shows under Steam; any other is just PC. */
const pcSystem = (game: IgdbGame): string =>
  game.external_games?.some((e) => e.external_game_source === STEAM_SOURCE)
    ? "steam"
    : "other-pc";

const unique = <T>(items: T[]): T[] => [...new Set(items)];

const systems = (game: IgdbGame): string[] =>
  unique(
    (game.platforms ?? []).flatMap((id) => {
      if (id === IGDB_PC) return [pcSystem(game)];
      const slug = IGDB_SYSTEMS[id];
      return slug ? [slug] : [];
    }),
  );

const releaseDate = (seconds: number | undefined): string | null =>
  seconds === undefined
    ? null
    : new Date(seconds * 1000).toISOString().slice(0, 10);

const PRECISION: Record<number, ReleasePrecision> = {
  0: "day",
  1: "month",
  2: "year",
  3: "quarter",
  4: "quarter",
  5: "quarter",
  6: "quarter",
};

/** How much of the first release date is known, from the release it was
 *  taken from. The surest wins where several share it: a day announced
 *  for one platform is a day. */
export const releasePrecision = (
  game: Pick<IgdbGame, "first_release_date" | "release_dates">,
): ReleasePrecision | null => {
  if (game.first_release_date === undefined) return null;
  const order: ReleasePrecision[] = ["day", "month", "quarter", "year"];
  const known = (game.release_dates ?? [])
    .filter((r) => r.date === game.first_release_date)
    .map((r) => PRECISION[r.date_format ?? -1])
    .filter((p): p is ReleasePrecision => p !== undefined)
    .sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return known[0] ?? null;
};

const companies = (
  game: IgdbGame,
  role: "developer" | "publisher",
): string[] =>
  unique(
    (game.involved_companies ?? [])
      .filter((c) => c[role] && c.company?.name)
      .map((c) => c.company!.name),
  );

/**
 * The series to group a game with. The franchise first: IGDB also files
 * games into narrower collections ("Ocarina of Time" and "Breath of the
 * Wild" inside Zelda), and the first one listed split a series in three.
 * A collection is the fallback for a game with no franchise. Franchise
 * ids are stored negative: the two are numbered separately, and a
 * collection and a franchise sharing an id would merge two series.
 */
export const pickSeries = (
  game: Pick<IgdbGame, "franchises" | "collections">,
): ExternalGame["series"] => {
  const franchise = game.franchises?.[0];
  if (franchise) return { id: -franchise.id, name: franchise.name };
  const collection = game.collections?.[0];
  return collection ? { id: collection.id, name: collection.name } : null;
};

/**
 * The picture across the top of a game page. A screenshot first: IGDB's
 * first artwork is often the logo or a poster with the title on it, which
 * fills a banner with giant letters, where a screenshot is the game itself.
 */
export const pickBanner = (
  game: Pick<IgdbGame, "screenshots" | "artworks">,
): string | null => {
  const scene = game.screenshots?.[0] ?? game.artworks?.[0];
  return scene ? igdbImage(scene.image_id, "1080p") : null;
};

/** Enough to choose from without a wall of near-identical frames. */
export const MAX_BACKDROPS = 12;

/**
 * The pictures a profile can take for its background. Screenshots first, as
 * for the banner, then the artworks: key art makes a fine background even
 * where its title lettering would crowd a game page.
 */
export const pickBackdrops = (
  game: Pick<IgdbGame, "screenshots" | "artworks">,
): GameBackdrop[] => {
  const ids = [...(game.screenshots ?? []), ...(game.artworks ?? [])].map(
    (image) => image.image_id,
  );
  return unique(ids)
    .slice(0, MAX_BACKDROPS)
    .map((id) => ({
      url: igdbImage(id, "1080p"),
      thumbUrl: igdbImage(id, "screenshot_med"),
    }));
};

/** Edition covers first, then regional ones, never the main cover twice. */
const altCovers = (game: IgdbGame, editions: AltCover[]): AltCover[] => {
  const regional = (game.game_localizations ?? []).flatMap((l) =>
    l.cover?.image_id
      ? [{ imageId: l.cover.image_id, label: l.region?.name ?? "Regional" }]
      : [],
  );
  const seen = new Set([game.cover?.image_id]);
  return [...editions, ...regional]
    .filter((c) => !seen.has(c.imageId) && seen.add(c.imageId))
    .slice(0, MAX_ALT_COVERS);
};

/* An .exe's name, or IGDB's grab-bag "Other" (Elden Ring's is "Great Rune"),
   would only turn up games nobody searched for. */
const UNSEARCHABLE_NAME = /executable|^other$/i;

/** The names a game is also searched by: acronyms, other spellings, titles
 *  in other languages. */
export const altNames = (game: IgdbGame): string[] =>
  unique(
    (game.alternative_names ?? [])
      .filter(
        ({ name, comment }) =>
          !UNSEARCHABLE_NAME.test(comment?.trim() ?? "") &&
          !/\.exe$/i.test(name.trim()),
      )
      .map(({ name }) => name.trim())
      .filter((name) => name !== "" && name !== game.name),
  );

export const toExternalGame = (
  game: IgdbGame,
  /** Covers of the game's editions, which IGDB keeps as games of their own. */
  editions: AltCover[] = [],
): ExternalGame => {
  const systemSlugs = systems(game);
  const cover = game.cover ? igdbImage(game.cover.image_id, "cover_big_2x") : null;
  // A wide picture for link previews, where a logo reads well.
  const wide = game.artworks?.[0] ?? game.screenshots?.[0];

  return {
    externalId: game.id,
    slug: game.slug,
    title: game.name,
    description: (game.summary || game.storyline || "").trim(),
    coverUrl: wide ? igdbImage(wide.image_id, "1080p") : cover,
    boxArtUrl: cover,
    bannerUrl: pickBanner(game),
    releaseDate: releaseDate(game.first_release_date),
    releasePrecision: releasePrecision(game),
    platformSlugs: unique(systemSlugs.map((s) => SYSTEM_FAMILY[s]!)),
    systemSlugs,
    genres: (game.genres ?? []).map(({ slug, name }) => ({ slug, name })),
    developers: companies(game, "developer"),
    publishers: companies(game, "publisher"),
    website:
      game.websites?.find((w) => w.type === OFFICIAL_WEBSITE)?.url ?? null,
    esrbRating: esrbRating(game),
    pegiRating: pegiRating(game),
    singlePlayer: singlePlayer(game),
    hasSexualContent: isSexualContent(
      game.name,
      (game.themes ?? []).includes(EROTIC_THEME),
    ),
    criticScore:
      game.aggregated_rating === undefined
        ? null
        : Math.round(game.aggregated_rating),
    igdbRatingCount: game.total_rating_count ?? null,
    similarIds: game.similar_games ?? [],
    series: pickSeries(game),
    altCovers: altCovers(game, editions),
    altNames: altNames(game),
  };
};
