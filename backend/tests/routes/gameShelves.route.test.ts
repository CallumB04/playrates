import request from "supertest";
import { describe, expect, it } from "vitest";
import { buildTestApp } from "../helpers/buildTestApp.js";
import { baseSeed, buildGame } from "../helpers/fixtures.js";

const HOUR = 3600;
/** Eight games alike but for their ids, from `first`. */
const eight = (first: number, over: Parameters<typeof buildGame>[0] = {}) =>
  Array.from({ length: 8 }, (_, i) =>
    buildGame({
      id: first + i,
      title: `Game ${first + i}`,
      slug: `game-${first + i}`,
      cover_url: "https://images.test/c.jpg",
      release_date: "2020-01-01",
      time_to_beat_sort: null,
      time_to_beat_main_sort: null,
      esrb_rating: null,
      ...over,
    }),
  );

const shelves = async (games: ReturnType<typeof buildGame>[]) => {
  const { app } = buildTestApp({ seed: { ...baseSeed(), games } });
  const response = await request(app).get("/api/v1/games/shelves");
  expect(response.status).toBe(200);
  return response as {
    headers: Record<string, string>;
    body: { data: { key: string; games: { id: number }[] }[] };
  };
};
const keys = (r: Awaited<ReturnType<typeof shelves>>) =>
  r.body.data.map((s) => s.key);

describe("the library's shelves", () => {
  it("sorts games by how long they take and how old they are", async () => {
    const found = await shelves([
      ...eight(1, { time_to_beat_main_sort: 6 * HOUR }),
      ...eight(11, { time_to_beat_sort: 60 * HOUR }),
      ...eight(21, { release_date: "1998-11-21" }),
      ...eight(31, { time_to_beat_sort: 20 * HOUR }),
    ]);
    expect(keys(found)).toEqual(["weekend", "worlds", "classics"]);
    expect(found.body.data.map((s) => s.games[0]!.id)).toEqual([1, 11, 21]);
    // The same for everyone, so the CDN may keep it.
    expect(found.headers["cache-control"]).toContain("public");
  });

  it("picks a weekend's games by the main story, not the extras", async () => {
    const found = await shelves([
      ...eight(1, {
        time_to_beat_main_sort: 8 * HOUR,
        time_to_beat_sort: 20 * HOUR,
      }),
      ...eight(11, {
        time_to_beat_main_sort: 12 * HOUR,
        time_to_beat_sort: 9 * HOUR,
      }),
    ]);
    expect(keys(found)).toEqual(["weekend"]);
    expect(found.body.data[0]!.games.map((g) => g.id)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it("puts a game on one shelf only, and leaves out one that can't fill", async () => {
    const found = await shelves(
      eight(1, {
        time_to_beat_main_sort: 6 * HOUR,
        release_date: "1998-11-21",
      }),
    );
    expect(keys(found)).toEqual(["weekend"]);
  });

  it.each([
    ["sexually explicit", { has_sexual_content: true }],
    ["rated for adults in America", { esrb_rating: "Mature" }],
    ["rated 18 in Europe", { pegi_rating: "18" }],
    ["only played online", { single_player: false }],
    ["without a cover", { cover_url: null, box_art_url: null }],
  ])("never shows a game that is %s", async (_why, over) => {
    const found = await shelves(
      eight(1, { release_date: "1998-11-21", ...over }),
    );
    expect(keys(found)).toEqual([]);
  });

  it.each([
    ["Roblox, which IGDB says can be played alone", 17269],
    ["Doki Doki Literature Club!, which has no age rating", 55935],
  ])("leaves out %s", async (_what, igdbId) => {
    const games = eight(1, { release_date: "1998-11-21" });
    const left = buildGame({ ...games[0]!, id: 99, igdb_id: igdbId });
    const found = await shelves([left, ...games]);
    expect(found.body.data[0]!.games.map((g) => g.id)).toEqual(
      games.map((g) => g.id),
    );
  });
});
