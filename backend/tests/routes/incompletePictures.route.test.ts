import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { buildTestApp, USER_A } from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildGame,
  buildGameLog,
  buildProfile,
} from "../helpers/fixtures.js";

const ids = [1, 2, 3];
const at = "2026-10-01T00:00:00.000Z";

const setup = () =>
  buildTestApp({
    seed: {
      ...baseSeed(),
      settings: { "wrapped_published:2026": at },
      wrappedShares: [{ user_id: USER_A, year: 2026 }],
      profiles: [buildProfile({ avatar_url: "https://example.test/me.jpg" })],
      games: ids.map((id) => buildGame({ id, slug: `game-${id}` })),
      gameLogs: ids.map((id) =>
        buildGameLog({ id, game_id: id, finish_date: "2026-03-10" }),
      ),
      gameLists: [
        {
          id: 1,
          user_id: USER_A,
          name: "Best of",
          description: "",
          visibility: "everyone",
          colour: null,
          ranked: true,
          kind: "list" as const,
          cover_game_ids: [],
          created_at: at,
          updated_at: at,
        },
      ],
      gameListItems: [{ list_id: 1, game_id: 1, position: 1, added_at: at }],
      gaming25s: [{ user_id: USER_A, created_at: at, updated_at: at }],
      gaming25Picks: [
        { user_id: USER_A, category: "best_story", game_id: 1, updated_at: at },
      ],
    },
  }).app;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T12:00:00Z"));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("", { status: 503 })),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a picture drawn without a cover that was slow to come", () => {
  it.each([
    "share/game/1.jpg",
    "lists/1/image",
    "gaming-25/devuser/image.png",
    "progress/devuser/card.png",
    "progress/devuser/moment.png?kind=finished&game=1",
    "wrapped/devuser/2026/image.png",
  ])(
    "is kept a minute, even at its own version: %s",
    async (path) => {
      const app = setup();
      const url = `/api/v1/${path}`;
      const stale = await request(app).get(
        `${url}${path.includes("?") ? "&" : "?"}v=1`,
      );
      // A moment has no version to be sent on to.
      const res =
        stale.status === 302
          ? await request(app).get(stale.headers.location!).buffer(true)
          : stale;
      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe(
        "public, max-age=60, s-maxage=60",
      );
    },
    20_000,
  );
});
