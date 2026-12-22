import type { Game, GameTimeToBeat } from "@playrates/shared";
import type { GameRow } from "../../types/database.types.js";
import { igdbImage } from "../../providers/games/igdb/igdb.mapper.js";

/** A games row with its platform and genre joins pulled in. */
export interface GameRowWithRelations extends GameRow {
  game_platforms?: { platform_slug: string }[] | null;
  game_systems?: { system_slug: string }[] | null;
  game_genres?: { genre_slug: string }[] | null;
}

/** Postgres numerics arrive as strings through some drivers. */
const num = (value: number | null): number | null =>
  value === null ? null : Number(value);

export const toGame = (row: GameRowWithRelations): Game => ({
  id: row.id,
  igdbId: row.igdb_id,
  slug: row.slug,
  title: row.title,
  description: row.description,
  // Tiles want the portrait cover; the wide art is for previews.
  coverUrl: row.box_art_url ?? row.cover_url,
  artworkUrl: row.banner_url ?? row.cover_url,
  releaseDate: row.release_date,
  // Said only where it's less than a day, which is what absent means.
  ...(row.release_precision && row.release_precision !== "day"
    ? { releasePrecision: row.release_precision }
    : {}),
  platforms: (row.game_platforms ?? []).map((p) => p.platform_slug),
  systems: (row.game_systems ?? []).map((s) => s.system_slug),
  genres: (row.game_genres ?? []).map((g) => g.genre_slug),
  developers: row.developers ?? [],
  publishers: row.publishers ?? [],
  website: row.website,
  esrbRating: row.esrb_rating,
  pegiRating: row.pegi_rating ?? null,
  hasSexualContent: row.has_sexual_content,
  isTrending: row.is_trending,
  criticScore: row.critic_score,
  altCovers: (row.alt_covers ?? []).map(({ imageId, label }) => ({
    url: igdbImage(imageId, "cover_big_2x"),
    label,
  })),
  logCount: row.log_count,
  avgRating: num(row.avg_rating),
  ratingCount: row.rating_count,
  timeToBeat: toTimeToBeat(row),
});

const hours = (seconds: number | null | undefined): number | null =>
  seconds ? seconds / 3600 : null;

const toTimeToBeat = (row: GameRow): GameTimeToBeat | null => {
  const times = {
    hastily: hours(row.time_to_beat_hastily),
    normally: hours(row.time_to_beat_normally),
    completely: hours(row.time_to_beat_completely),
  };
  if (Object.values(times).every((t) => t === null)) return null;
  return { ...times, count: row.time_to_beat_count ?? 0 };
};

/** Kept for the existing import name. */
export type GameRowWithPlatforms = GameRowWithRelations;
