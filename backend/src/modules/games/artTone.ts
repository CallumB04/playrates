import { isIgdbImage, type ArtTone } from "@playrates/shared";
import type { GameRow } from "../../types/database.types.js";
import { fetchPicture, type Fetch } from "../share/draw.js";
import type { GamesRepository } from "./games.repository.js";

/** How bright a picture is on average, 0 to 255, before it counts as pale.
 *  Well past the middle: white words hold on a mid blue, dark ones don't. */
const PALE = 150;

/** The most pictures read for one request; the rest wait for the next. */
const AT_ONCE = 6;

/** Whether words stand on this picture in white or in ink. */
export const toneOf = async (picture: Buffer): Promise<ArtTone> => {
  const { default: sharp } = await import("sharp");
  const pixels = await sharp(picture)
    .resize(32, 18, { fit: "cover" })
    .flatten()
    .greyscale()
    .raw()
    .toBuffer();
  const sum = pixels.reduce((total, value) => total + value, 0);
  return sum / pixels.length >= PALE ? "light" : "dark";
};

type Toned = Pick<GameRow, "id" | "banner_url" | "art_tone" | "art_tone_url">;

/** The tone kept for the picture the game has now, if it has been read. */
export const keptTone = (game: Omit<Toned, "id">): ArtTone | undefined =>
  game.art_tone && game.art_tone_url === game.banner_url
    ? game.art_tone
    : undefined;

/**
 * Reads the tone of any of these games' pictures not read yet, after the
 * response has gone: the page takes them as dark meanwhile, and has the
 * answer next time. One that can't be fetched is left until the server
 * next starts, rather than tried on every visit.
 */
export const createArtTones = (
  repo: Pick<GamesRepository, "setArtTone">,
  defer: (work: Promise<unknown>) => void,
  fetchImpl: Fetch = fetch,
) => {
  const asked = new Set<string>();
  const read = async (id: number, url: string) => {
    try {
      const picture = await fetchPicture(url, fetchImpl, "screenshot_med");
      if (picture) await repo.setArtTone(id, url, await toneOf(picture.bytes));
    } catch {
      // It isn't worth more than a dark ground.
    }
  };
  return (games: Toned[]): void => {
    let left = AT_ONCE;
    for (const game of games) {
      const { id, banner_url: url } = game;
      if (left === 0) return;
      if (!url || !isIgdbImage(url) || keptTone(game) || asked.has(url)) {
        continue;
      }
      asked.add(url);
      left -= 1;
      defer(read(id, url));
    }
  };
};
