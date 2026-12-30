import type { ReleasePrecision } from "@playrates/shared";
/**
 * The seam between PlayRates and whichever games API is in use (IGDB).
 * Everything above deals in `ExternalGame`, so another source would be a
 * new folder beside igdb/.
 */

import type { GameBackdrop } from "@playrates/shared";
export interface ExternalGenre {
  slug: string;
  name: string;
}

export interface ExternalGame {
  externalId: number;
  slug: string;
  title: string;
  description: string;
  /** Wide art, for link previews. */
  coverUrl: string | null;
  /** The portrait cover every tile shows. */
  boxArtUrl: string | null;
  /** The picture across the top of the game's page. */
  bannerUrl: string | null;
  /** YYYY-MM-DD */
  releaseDate: string | null;
  /** How much of it is known; absent where the source doesn't say. */
  releasePrecision?: ReleasePrecision | null;
  /** Already translated to PlayRates platform family slugs. */
  platformSlugs: string[];
  /** The individual machines within those families. */
  systemSlugs: string[];
  genres: ExternalGenre[];
  developers: string[];
  publishers: string[];
  /** The game's own site, not a store page. */
  website: string | null;
  /** In words: "Mature", "Everyone 10+". */
  esrbRating: string | null;
  /** PEGI's age: "3", "7", "12", "16" or "18". */
  pegiRating?: string | null;
  /** Can be played alone, and isn't an MMO or a battle royale. Null where
   *  the source doesn't say. */
  singlePlayer?: boolean | null;
  hasSexualContent: boolean;
  /** Professional reviews, averaged, 0-100. */
  criticScore: number | null;
  /** How many people have rated it upstream: how well known it is. */
  igdbRatingCount: number | null;
  /** Upstream ids of games like it, whether or not they are here. */
  similarIds: number[];
  /** The series it belongs to, if any. */
  series: { id: number; name: string } | null;
  /** Other covers: special editions, then regional releases. Image ids,
   *  with what each one is. */
  altCovers: AltCover[];
  /** Other names it goes by, for search: "GTA V", "BotW", other languages. */
  altNames: string[];
}

export interface AltCover {
  imageId: string;
  label: string;
}

export interface GamePage {
  games: ExternalGame[];
  /** Total matching the query upstream, for progress reporting. */
  total: number;
  hasNext: boolean;
}

/** How long a game takes, from the provider's players: rushed, with some
 *  extras, and to 100%, in seconds, with how many people answered. */
export interface ExternalTimeToBeat {
  externalId: number;
  hastily: number | null;
  normally: number | null;
  completely: number | null;
  count: number;
}

export interface GamesProvider {
  readonly name: string;
  /** True when the provider has the configuration it needs to run. */
  readonly isConfigured: boolean;
  search(query: string, limit?: number): Promise<ExternalGame[]>;
  getById(externalId: number): Promise<ExternalGame | null>;
  /** One page of the catalogue, best known first. */
  listByPopularity(page: number, pageSize: number): Promise<GamePage>;
  /** Games released between two dates (YYYY-MM-DD, inclusive), best known
   *  first. */
  listByDate(query: {
    from: string;
    to: string;
    page: number;
    pageSize: number;
  }): Promise<GamePage>;
  /** Upstream ids of what is trending now, most first. */
  trendingIds(limit: number): Promise<number[]>;
  /** A game's wide pictures, the ones a profile can wear. */
  backdropsOf(externalId: number): Promise<GameBackdrop[]>;
  /** Steam appids to upstream ids, for those it knows. */
  fromSteam(appids: number[]): Promise<Map<number, number>>;
  /** Many games by upstream id, filter or not, as getById. */
  getByIds(externalIds: number[]): Promise<ExternalGame[]>;
  /** Upstream ids of the games on Switch 2 whose entry there, or their
   *  Switch 2 edition's, has changed since. */
  onSwitch2Since(since: Date): Promise<number[]>;
  /** Every game's time to beat the provider has. */
  allTimesToBeat(): Promise<ExternalTimeToBeat[]>;
  /** The times it has for these games; one without any is left out. */
  timesToBeatOf(externalIds: number[]): Promise<ExternalTimeToBeat[]>;
}

/** Used when no credentials are set. Returns empty results rather than throwing,
 *  so the app runs on its local catalogue. */
export const nullGamesProvider: GamesProvider = {
  name: "none",
  isConfigured: false,
  async search() {
    return [];
  },
  async getById() {
    return null;
  },
  async listByPopularity() {
    return { games: [], total: 0, hasNext: false };
  },
  async listByDate() {
    return { games: [], total: 0, hasNext: false };
  },
  async trendingIds() {
    return [];
  },
  async backdropsOf() {
    return [];
  },
  async fromSteam() {
    return new Map();
  },
  async getByIds() {
    return [];
  },
  async onSwitch2Since() {
    return [];
  },
  async allTimesToBeat() {
    return [];
  },
  async timesToBeatOf() {
    return [];
  },
};
