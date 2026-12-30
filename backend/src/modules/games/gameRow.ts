import { isDeepStrictEqual } from "node:util";
import type { ExternalGame } from "../../providers/games/GamesProvider.js";
import type { GameRowWithPlatforms } from "./games.mapper.js";

/** Every column an upstream game decides. Ours (log counts, ratings, the
 *  trending flag) are left alone. */
export const toRow = (g: ExternalGame, now: string) => ({
  igdb_id: g.externalId,
  slug: g.slug,
  title: g.title,
  // An empty one keeps whatever the game had rather than wiping it.
  ...(g.description ? { description: g.description } : {}),
  cover_url: g.coverUrl,
  box_art_url: g.boxArtUrl,
  banner_url: g.bannerUrl,
  release_date: g.releaseDate,
  // Left alone where the source didn't say.
  ...(g.releasePrecision !== undefined
    ? { release_precision: g.releasePrecision }
    : {}),
  has_sexual_content: g.hasSexualContent,
  developers: g.developers,
  publishers: g.publishers,
  website: g.website,
  esrb_rating: g.esrbRating,
  // Left alone where the source didn't say, as the description is.
  ...(g.pegiRating !== undefined ? { pegi_rating: g.pegiRating } : {}),
  ...(g.singlePlayer !== undefined ? { single_player: g.singlePlayer } : {}),
  critic_score: g.criticScore,
  igdb_rating_count: g.igdbRatingCount,
  similar_igdb_ids: g.similarIds,
  series_id: g.series?.id ?? null,
  series_name: g.series?.name ?? null,
  alt_covers: g.altCovers,
  alt_names: g.altNames,
  synced_at: now,
});

const sorted = (slugs: string[]) => [...new Set(slugs)].sort();

/** Whether the catalogue already has everything the source just said, so
 *  there's nothing to write. */
export const saysNothingNew = (
  row: GameRowWithPlatforms,
  game: ExternalGame,
): boolean => {
  const { synced_at: _, ...said } = toRow(game, "");
  const held = row as unknown as Record<string, unknown>;
  return (
    Object.entries(said).every(([column, value]) =>
      isDeepStrictEqual(held[column] ?? null, value ?? null),
    ) &&
    isDeepStrictEqual(
      sorted((row.game_platforms ?? []).map((p) => p.platform_slug)),
      sorted(game.platformSlugs),
    ) &&
    isDeepStrictEqual(
      sorted((row.game_systems ?? []).map((s) => s.system_slug)),
      sorted(game.systemSlugs),
    ) &&
    isDeepStrictEqual(
      sorted((row.game_genres ?? []).map((g) => g.genre_slug)),
      sorted(game.genres.map((g) => g.slug)),
    )
  );
};
