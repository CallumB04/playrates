import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import {
  createArtTones,
  keptTone,
  toneOf,
} from "../../src/modules/games/artTone.js";

const picture = (background: string) =>
  sharp({ create: { width: 64, height: 36, channels: 3, background } })
    .jpeg()
    .toBuffer();
const igdb = (id: string) =>
  `https://images.igdb.com/igdb/image/upload/t_1080p/${id}.jpg`;

describe("toneOf", () => {
  it("calls snow pale, and night, a mid blue and bright red dark", async () => {
    expect(await toneOf(await picture("#e8ecf2"))).toBe("light");
    expect(await toneOf(await picture("#101018"))).toBe("dark");
    expect(await toneOf(await picture("#2f7fd8"))).toBe("dark");
    expect(await toneOf(await picture("#e02020"))).toBe("dark");
  });
});

describe("keptTone", () => {
  it("stands only for the picture it was read from", () => {
    const game = { banner_url: "a", art_tone: "light", art_tone_url: "a" };
    expect(keptTone({ ...game, art_tone: "light" })).toBe("light");
    expect(
      keptTone({ ...game, art_tone: "light", banner_url: "b" }),
    ).toBeUndefined();
    expect(keptTone({ banner_url: "a" })).toBeUndefined();
  });
});

describe("createArtTones", () => {
  const setup = (answer: () => Promise<Response>) => {
    const setArtTone = vi.fn().mockResolvedValue(undefined);
    const work: Promise<unknown>[] = [];
    const fetchImpl = vi.fn(answer);
    const read = createArtTones(
      { setArtTone },
      (w) => void work.push(w),
      fetchImpl as unknown as typeof fetch,
    );
    return { setArtTone, fetchImpl, read, done: () => Promise.all(work) };
  };
  const snow = async () =>
    new Response(new Uint8Array(await picture("#ffffff")), {
      headers: { "content-type": "image/jpeg" },
    });

  it("reads a small copy of each new picture once, and keeps its tone", async () => {
    const { setArtTone, fetchImpl, read, done } = setup(snow);
    const game = { id: 7, banner_url: igdb("sc1") };
    read([game, game, { id: 8, banner_url: null }]);
    read([game]);
    await done();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      igdb("sc1").replace("1080p", "screenshot_med"),
      expect.anything(),
    );
    expect(setArtTone).toHaveBeenCalledExactlyOnceWith(7, igdb("sc1"), "light");
  });

  it("asks nothing for a tone already kept, or a picture from elsewhere", () => {
    const { fetchImpl, read } = setup(snow);
    read([
      {
        id: 7,
        banner_url: igdb("sc1"),
        art_tone: "dark",
        art_tone_url: igdb("sc1"),
      },
      { id: 8, banner_url: "https://img.test/a.jpg" },
    ]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("lets a picture that won't come go, without failing", async () => {
    const { setArtTone, read, done } = setup(() =>
      Promise.reject(new Error("down")),
    );
    read([{ id: 7, banner_url: igdb("sc1") }]);
    await done();
    expect(setArtTone).not.toHaveBeenCalled();
  });
});
