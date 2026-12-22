import { describe, expect, it, vi } from "vitest";
import {
  drawn,
  fetchPicture,
  type Fetch,
} from "../../src/modules/share/draw.js";

const COVER = "https://example.test/cover.jpg";
const cover = () =>
  new Response("cover", { headers: { "content-type": "image/jpeg" } });

/** A fetch that gives each of these in turn, an Error thrown. */
const answers = (...given: (Response | Error)[]) => {
  const fake = vi.fn(async () => {
    const next = given.shift()!;
    if (next instanceof Error) throw next;
    return next;
  });
  return { fake, fetchImpl: fake as unknown as Fetch };
};

const draw = (fetchImpl: Fetch) =>
  drawn(
    async () =>
      (await fetchPicture(COVER, fetchImpl))?.bytes ?? Buffer.from("none"),
  );

describe("a picture's covers", () => {
  it("asks again for one that timed out, and the picture is whole", async () => {
    const { fake, fetchImpl } = answers(new Error("timed out"), cover());
    const { picture, complete } = await draw(fetchImpl);
    expect(picture.toString()).toBe("cover");
    expect(complete).toBe(true);
    expect(fake).toHaveBeenCalledTimes(2);
  });

  it.each([408, 429, 503])("asks again after a %i", async (status) => {
    const { fetchImpl } = answers(new Response("", { status }), cover());
    expect((await draw(fetchImpl)).complete).toBe(true);
  });

  it("gives up after a second failure and says the picture isn't whole", async () => {
    const { fake, fetchImpl } = answers(
      new Error("timed out"),
      new Response("", { status: 500 }),
    );
    const { picture, complete } = await draw(fetchImpl);
    expect(picture.toString()).toBe("none");
    expect(complete).toBe(false);
    expect(fake).toHaveBeenCalledTimes(2);
  });

  it("takes a cover that's gone as an answer, not a delay", async () => {
    const { fake, fetchImpl } = answers(new Response("", { status: 404 }));
    expect((await draw(fetchImpl)).complete).toBe(true);
    expect(fake).toHaveBeenCalledTimes(1);
  });

  it("keeps one picture's missing cover from marking another", async () => {
    const [bad, good] = await Promise.all([
      draw(answers(new Error("slow"), new Error("slow")).fetchImpl),
      draw(answers(cover()).fetchImpl),
    ]);
    expect([bad.complete, good.complete]).toEqual([false, true]);
  });
});
