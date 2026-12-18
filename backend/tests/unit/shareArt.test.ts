import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { ground } from "../../src/modules/share/art.js";
import {
  coverWall,
  formatAverage,
  formatRating,
  quoteOf,
} from "../../src/modules/share/cards.js";
import { cardVersion } from "../../src/modules/share/versions.js";

describe("quoteOf", () => {
  it("quotes a short review whole, in curly quotes", () => {
    expect(quoteOf("  Loved it.\n\nEvery minute. ")).toBe(
      "“Loved it. Every minute.”",
    );
  });

  it("cuts a long one at a word and closes it with an ellipsis", () => {
    const quote = quoteOf(`${"word ".repeat(60)}end`)!;
    expect(quote.length).toBeLessThanOrEqual(153);
    expect(quote).toMatch(/^“word( word)*…”$/);
  });

  it("leaves no stray punctuation before the ellipsis", () => {
    const quote = quoteOf(`${"a".repeat(140)} stop, ${"b".repeat(40)}`)!;
    expect(quote.endsWith("stop…”")).toBe(true);
  });

  it("has nothing to say for an empty review", () => {
    expect(quoteOf("   ")).toBeNull();
  });
});

describe("the cards' ratings", () => {
  it("writes one person's rating with only the decimals it needs", () => {
    expect(formatRating(9)).toBe("9");
    expect(formatRating(9.5)).toBe("9.5");
  });

  it("writes an average to two decimals, as the site does", () => {
    expect(formatAverage(8)).toBe("8.00");
    expect(formatAverage(7.594)).toBe("7.59");
  });
});

describe("cardVersion", () => {
  it("is the same for the same card, and moves when it changes", () => {
    expect(cardVersion("game", { average: 8 })).toBe(
      cardVersion("game", { average: 8 }),
    );
    expect(cardVersion("game", { average: 8 })).not.toBe(
      cardVersion("game", { average: 8.5 }),
    );
    expect(cardVersion("x")).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe("ground", () => {
  const size = { width: 300, height: 200 };
  const shade = {
    to: "right" as const,
    stops: [
      [0, 1],
      [1, 0],
    ] as [number, number][],
  };
  const pixel = async (uri: string, x: number, y: number) => {
    const { data, info } = await sharp(
      Buffer.from(uri.split(",")[1]!, "base64"),
    )
      .raw()
      .toBuffer({ resolveWithObject: true });
    const at = (y * info.width + x) * info.channels;
    return [data[at]!, data[at + 1]!, data[at + 2]!] as const;
  };
  const serving = (bytes: Buffer) =>
    (async () =>
      new Response(new Uint8Array(bytes), {
        headers: { "content-type": "image/jpeg" },
      })) as unknown as typeof fetch;

  it("lays covers hanging off the edges cut to the canvas", async () => {
    const white = await sharp({
      create: { width: 30, height: 40, channels: 3, background: "#ffffff" },
    })
      .jpeg()
      .toBuffer();
    const uri = await ground(
      size,
      {
        wall: [
          {
            url: "https://images.test/a.jpg",
            left: 200,
            top: -20,
            width: 60,
            height: 80,
          },
          {
            url: "https://images.test/b.jpg",
            left: 260,
            top: 150,
            width: 60,
            height: 80,
          },
          {
            url: "https://images.test/c.jpg",
            left: 400,
            top: 0,
            width: 60,
            height: 80,
          },
        ],
        shade: { to: "down", stops: [[0, 0]] },
      },
      serving(white),
    );
    const [r] = await pixel(uri, 230, 10);
    expect(r).toBeGreaterThan(200);
    const [corner] = await pixel(uri, 290, 190);
    expect(corner).toBeGreaterThan(200);
  });

  it("leaves plain ink where the art can't be had", async () => {
    const uri = await ground(
      size,
      { art: "https://images.test/art.jpg", tint: [255, 0, 0], shade },
      (async () =>
        new Response("gone", { status: 404 })) as unknown as typeof fetch,
    );
    const [r, g, b] = await pixel(uri, 150, 100);
    expect(Math.max(r, g, b)).toBeLessThan(60);
  });

  it("leaves plain ink where the art isn't a picture after all", async () => {
    const uri = await ground(
      size,
      { art: "https://images.test/art.jpg", shade },
      serving(Buffer.from("not a picture")),
    );
    expect(uri).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("darkens the art as asked", async () => {
    const white = await sharp({
      create: { width: 30, height: 20, channels: 3, background: "#ffffff" },
    })
      .jpeg()
      .toBuffer();
    const light = await ground(
      size,
      {
        art: "https://images.test/art.jpg",
        dim: 0,
        shade: { to: "down", stops: [[0, 0]] },
      },
      serving(white),
    );
    const dark = await ground(
      size,
      {
        art: "https://images.test/art.jpg",
        dim: 0.8,
        shade: { to: "down", stops: [[0, 0]] },
      },
      serving(white),
    );
    expect((await pixel(dark, 150, 100))[0]).toBeLessThan(
      (await pixel(light, 150, 100))[0],
    );
  });
});

describe("coverWall", () => {
  it("runs five to a row down the right, off the top as it starts", () => {
    const wall = coverWall(
      Array.from({ length: 15 }, () => null),
      -40,
    );
    expect(wall[0]!.top).toBe(-40);
    expect(wall[5]!.top).toBeGreaterThan(wall[0]!.top);
    expect(wall[4]!.left + wall[4]!.width).toBeGreaterThan(1200);
  });
});
