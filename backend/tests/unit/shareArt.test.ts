import { describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  ACCENTS,
  ground,
  levelColour,
  signature,
  title,
} from "../../src/modules/share/art.js";
import { loadFonts, toPng, type Node } from "../../src/modules/share/draw.js";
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

describe("levelColour", () => {
  it("is the site's gold by default, and a chosen theme's own colour", () => {
    expect(levelColour("default")).toBe("#ffc933");
    expect(levelColour("retro")).toBe(ACCENTS.retro.accent);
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
  it("runs four to a row down the right, off the top as it starts", () => {
    const wall = coverWall(
      Array.from({ length: 15 }, () => null),
      -40,
    );
    expect(wall[0]!.top).toBe(-40);
    expect(wall[4]!.top).toBeGreaterThan(wall[0]!.top);
    expect(wall[3]!.left + wall[3]!.width).toBeGreaterThan(1200);
  });
});

// The first picture starts satori and resvg, slow with the whole suite at once.
describe("the words on a picture", () => {
  const size = { width: 640, height: 400 };
  /** The rows of the picture with anything drawn on them. */
  const inked = async (node: Node) => {
    const { data, info } = await sharp(
      await toPng(
        { type: "div", props: { style: { display: "flex" }, children: node } },
        size,
        await loadFonts(),
      ),
    )
      .raw()
      .toBuffer({ resolveWithObject: true });
    const drawnAt = (x: number, y: number) =>
      data[(y * info.width + x) * info.channels + 3]! > 128;
    const across = Array.from({ length: info.width }, (_, x) => x);
    const rows = Array.from({ length: info.height }, (_, y) => y).filter((y) =>
      across.some((x) => drawnAt(x, y)),
    );
    const lowest = (from: number, to: number) =>
      Math.max(
        ...rows.filter((y) =>
          across.slice(from, to).some((x) => drawnAt(x, y)),
        ),
      );
    return { rows, lowest };
  };

  it("cuts a title too long for its card at three lines", async () => {
    const short = await inked(title("Elden Ring", 52));
    const long = await inked(
      title("The Battle for Middle-earth ".repeat(8), 52),
    );
    expect(long.rows.at(-1)!).toBeGreaterThan(short.rows.at(-1)! + 52);
    expect(long.rows.at(-1)!).toBeLessThan(52 * 1.06 * 3);
  }, 60_000);

  it("stands what's beside the wordmark on the letters' own line", async () => {
    const ring = 44;
    const width = Math.round((1523 / 238) * ring);
    const { lowest } = await inked(signature(ring, "2026"));
    // The ring's stem, then the figures: neither hangs below the line.
    expect(
      Math.abs(lowest(0, 9) - lowest(width + 14, 640)),
    ).toBeLessThanOrEqual(2);
  }, 60_000);
});
