import request from "supertest";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { authHeader, buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import { baseSeed, buildGame, buildGameLog } from "../helpers/fixtures.js";

const ART = "https://images.igdb.com/igdb/image/upload/t_1080p/sc1.jpg";

afterEach(() => vi.unstubAllGlobals());

const setup = async () => {
  const snow = await sharp({
    create: { width: 32, height: 18, channels: 3, background: "#ffffff" },
  })
    .jpeg()
    .toBuffer();
  const fetched = vi.fn(
    async () =>
      new Response(new Uint8Array(snow), {
        headers: { "content-type": "image/jpeg" },
      }),
  );
  vi.stubGlobal("fetch", fetched);
  const { app, email } = buildTestApp({
    seed: {
      ...baseSeed(),
      games: [buildGame({ banner_url: ART })],
      gameLogs: [
        buildGameLog({ status: "playing", played_status: null, rating: null }),
      ],
    },
  });
  const shelf = (status: string) =>
    request(app)
      .get(`/api/v1/me/shelf?status=${status}`)
      .set("Authorization", authHeader(USER_A));
  return { shelf, fetched, email };
};

describe("the tone of a game's art", () => {
  it("answers the playing shelf at once without it, and with it from then on", async () => {
    const { shelf, fetched, email } = await setup();
    const first = await shelf("playing");
    expect(first.status).toBe(200);
    expect(first.body.data[0].game.artworkUrl).toBe(ART);
    expect(first.body.data[0].game).not.toHaveProperty("artTone");

    await email.flush();
    const second = await shelf("playing");
    expect(second.body.data[0].game.artTone).toBe("light");
    expect(fetched).toHaveBeenCalledOnce();
  });

  it("reads nothing for the other shelves, which put no words on art", async () => {
    const { shelf, fetched, email } = await setup();
    await shelf("backlog");
    await shelf("played");
    await email.flush();
    expect(fetched).not.toHaveBeenCalled();
  });
});
