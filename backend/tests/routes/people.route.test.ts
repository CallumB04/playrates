import { describe, expect, it } from "vitest";
import request from "supertest";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildFriendship,
  buildGame,
  buildGameLog,
  buildNotification,
  buildProfile,
  buildReview,
} from "../helpers/fixtures.js";

const USER_C = "33333333-3333-3333-3333-333333333333";

/** A and B rated the same three games; C rated game 1 only. */
const seed = () => {
  const base = baseSeed();
  const rate = (id: number, user: string, game: number, rating: number) =>
    buildGameLog({
      id,
      user_id: user,
      game_id: game,
      status: "played",
      rating,
    });
  return {
    ...base,
    profiles: [...base.profiles, buildProfile({ id: USER_C, username: "cy" })],
    games: [1, 2, 3].map((id) => buildGame({ id, title: `Game ${id}` })),
    gameLogs: [
      rate(1, USER_A, 1, 9),
      rate(2, USER_A, 2, 7),
      rate(3, USER_A, 3, 5),
      rate(4, USER_B, 1, 8),
      rate(5, USER_B, 2, 7),
      rate(6, USER_B, 3, 6),
      rate(7, USER_C, 1, 10),
    ],
  };
};

const matches = (app: Parameters<typeof request>[0], as = USER_A) =>
  request(app)
    .get("/api/v1/me/friends/matches")
    .set("Authorization", authHeader(as));

describe("taste matches", () => {
  it("finds who rates like you, with how closely", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await matches(app);
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      expect.objectContaining({
        user: expect.objectContaining({ id: USER_B }),
        shared: 3,
        agreement: 93,
      }),
    ]);
  });

  it("leaves out friends, who are found already", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        friendships: [buildFriendship({ status: "accepted" })],
      },
    });
    expect((await matches(app)).body.data).toEqual([]);
  });

  it("leaves out profiles not open to everyone", async () => {
    const s = seed();
    s.profiles.find((p) => p.id === USER_B)!.profile_visibility = "friends";
    const { app } = buildTestApp({ seed: s });
    expect((await matches(app)).body.data).toEqual([]);
  });

  it("needs a session", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await request(app).get("/api/v1/me/friends/matches")).status).toBe(
      401,
    );
  });
});

describe("a game's fans", () => {
  it("lists who rated it 8 or more, highest first, to anyone", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app).get("/api/v1/games/1/fans");
    expect(response.status).toBe(200);
    expect(
      response.body.data.map(
        (f: { user: { username: string }; rating: number }) => [
          f.user.username,
          f.rating,
        ],
      ),
    ).toEqual([
      ["cy", 10],
      ["devuser", 9],
      [expect.any(String), 8],
    ]);
  });

  it("doesn't get in the way of the game itself", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await request(app).get("/api/v1/games/1")).status).toBe(200);
    expect((await request(app).get("/api/v1/games/x/fans")).status).toBe(422);
  });
});

const shared = (app: Parameters<typeof request>[0], as = USER_A) =>
  request(app)
    .get("/api/v1/me/friends/shared")
    .set("Authorization", authHeader(as));

describe("people who play what you play", () => {
  it("finds those who logged the same games, most in common first, naming a few", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await shared(app);
    expect(response.status).toBe(200);
    expect(
      response.body.data.map((m: { user: { id: string } }) => m.user.id),
    ).toEqual([USER_B, USER_C]);
    expect(response.body.data[0]).toMatchObject({
      shared: 3,
      games: expect.arrayContaining([
        expect.objectContaining({ id: 1, title: "Game 1" }),
      ]),
    });
  });

  it("leaves out profiles not open to everyone", async () => {
    const s = seed();
    s.profiles.find((p) => p.id === USER_B)!.profile_visibility = "private";
    const { app } = buildTestApp({ seed: s });
    const ids = (await shared(app)).body.data.map(
      (m: { user: { id: string } }) => m.user.id,
    );
    expect(ids).not.toContain(USER_B);
  });

  it("names up to five games, each with its portrait cover", async () => {
    const s = seed();
    s.games = [1, 2, 3, 4, 5, 6].map((id) =>
      buildGame({
        id,
        title: `Game ${id}`,
        cover_url: `https://images.test/wide-${id}.jpg`,
        box_art_url: `https://images.test/box-${id}.jpg`,
      }),
    );
    s.gameLogs = [USER_A, USER_B].flatMap((user_id, u) =>
      s.games.map((g) =>
        buildGameLog({
          id: u * 10 + g.id,
          user_id,
          game_id: g.id,
          status: "played",
        }),
      ),
    );
    // C shares game 1 as well, so it says the least about B.
    s.gameLogs.push(
      buildGameLog({ id: 99, user_id: USER_C, game_id: 1, status: "played" }),
    );
    const { app } = buildTestApp({ seed: s });
    const [first] = (await shared(app)).body.data;
    expect(first.shared).toBe(6);
    expect(first.games.map((g: { id: number }) => g.id)).toEqual([
      2, 3, 4, 5, 6,
    ]);
    expect(first.games[0].coverUrl).toBe("https://images.test/box-2.jpg");
  });

  it("leaves out friends, who are found already", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        friendships: [buildFriendship({ status: "accepted" })],
      },
    });
    const ids = (await shared(app)).body.data.map(
      (m: { user: { id: string } }) => m.user.id,
    );
    expect(ids).toEqual([USER_C]);
  });

  it("doesn't match on, or name, an adult game", async () => {
    const s = seed();
    s.games = s.games.map((g) =>
      g.id === 1 ? { ...g, has_sexual_content: true } : g,
    );
    const { app } = buildTestApp({ seed: s });
    const data = (await shared(app)).body.data;
    expect(data.map((m: { user: { id: string } }) => m.user.id)).toEqual([
      USER_B,
    ]);
    expect(data[0].shared).toBe(2);
    expect(JSON.stringify(data)).not.toContain("Game 1");
  });

  it("needs signing in", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await request(app).get("/api/v1/me/friends/shared")).status).toBe(
      401,
    );
  });
});

describe("hiding when you're online", () => {
  const onlineTo = async (hide: boolean, path: string, friends = false) => {
    const s = seed();
    Object.assign(
      s.profiles.find((p) => p.id === USER_B)!,
      {
        last_seen_at: new Date().toISOString(),
        hide_online: hide,
      },
    );
    const { app } = buildTestApp({
      seed: {
        ...s,
        friendships: friends ? [buildFriendship({ status: "accepted" })] : [],
        reviews: [buildReview({ user_id: USER_B, log_id: 4 })],
        notifications: [
          buildNotification({
            kind: "friend_accepted",
            user_id: USER_A,
            actor_id: USER_B,
            created_at: new Date().toISOString(),
          }),
        ],
      },
    });
    const { body } = await request(app)
      .get(path)
      .set("Authorization", authHeader(USER_A));
    const people: { id?: string; online?: boolean }[] = [];
    JSON.stringify(body, (_key, value) => {
      if (value?.id === USER_B && "online" in value) people.push(value);
      return value;
    });
    expect(people, path).not.toHaveLength(0);
    return people.some((p) => p.online);
  };

  it.each([
    ["the friends list", "/api/v1/me/friends", true],
    ["friends' activity", "/api/v1/me/friends/activity", true],
    ["taste matches", "/api/v1/me/friends/matches", false],
    ["a game's fans", "/api/v1/games/1/fans", false],
    ["a review", "/api/v1/reviews/1", false],
    ["a notification", "/api/v1/me/notifications", true],
  ])("is kept on %s", async (_name, path, friends) => {
    expect(await onlineTo(false, path, friends)).toBe(true);
    expect(await onlineTo(true, path, friends)).toBe(false);
  });
});
