import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { GAMING_25_CATEGORIES } from "@playrates/shared";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildAwardCategory,
  buildAwardNominee,
  buildAwardShow,
  buildEvent,
  buildFriendship,
  buildGame,
  buildMessage,
  buildNotification,
  buildProfile,
  buildThread,
  doc,
} from "../helpers/fixtures.js";

/* A is devuser, B is frienduser, C is thirduser. B has blocked A, so each
   test asks as both: the one who blocked, and the one who was blocked. */
const USER_C = "33333333-3333-3333-3333-333333333333";
const NOW = "2026-03-01T00:00:00.000Z";
const blocks = [{ blocker_id: USER_B, blocked_id: USER_A, created_at: NOW }];

const BOTH_WAYS = [
  ["the blocked", USER_A, "frienduser"],
  ["the blocker", USER_B, "devuser"],
] as const;

const seed = (extra: object = {}) => ({
  ...baseSeed(),
  profiles: [
    buildProfile({ xp: 100 }),
    buildProfile({ id: USER_B, username: "frienduser", xp: 200 }),
    buildProfile({ id: USER_C, username: "thirduser", xp: 300 }),
  ],
  blocks,
  ...extra,
});

const get = async (app: Express, path: string, viewer?: string) => {
  const asked = request(app).get(`/api/v1${path}`);
  const res = await (viewer
    ? asked.set("Authorization", authHeader(viewer))
    : asked);
  expect(res.status).toBe(200);
  return res.body;
};

/** Everywhere in an answer, not only where a name is expected. */
const names = (body: unknown, username: string) =>
  JSON.stringify(body).includes(username);

describe("leaderboards across a block", () => {
  it.each(BOTH_WAYS)(
    "keeps the other's place on the site's board but not their name, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({ seed: seed() });
      const body = await get(app, "/progress/leaderboard?period=all", viewer);
      expect(names(body, hidden)).toBe(false);
      expect(names(body, "thirduser")).toBe(true);
      expect(body.rows.map((r: { rank: number }) => r.rank)).toEqual([1, 2, 3]);
      expect(body.rows.filter((r: { hidden?: true }) => r.hidden)).toHaveLength(
        1,
      );
    },
  );

  const awards = () =>
    seed({
      events: [buildEvent()],
      awardShows: [buildAwardShow()],
      awardCategories: [buildAwardCategory()],
      awardNominees: [buildAwardNominee({ id: 100, won: true })],
      awardPicks: [USER_A, USER_B, USER_C].map((user_id) => ({
        user_id,
        category_id: 10,
        nominee_id: 100,
      })),
    });

  it.each(BOTH_WAYS)(
    "counts the other on an awards board without naming them, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({ seed: awards() });
      const body = await get(
        app,
        "/events/the-game-awards-2026/leaderboard",
        viewer,
      );
      expect(names(body, hidden)).toBe(false);
      expect(body.tiers[0].players).toBe(3);
      expect(body.tiers[0].people).toContainEqual({ hidden: true });
    },
  );

  it("changes neither for anyone else, signed out included", async () => {
    const { app } = buildTestApp({ seed: awards() });
    for (const viewer of [undefined, USER_C]) {
      for (const path of [
        "/progress/leaderboard?period=all",
        "/events/the-game-awards-2026/leaderboard",
      ]) {
        const body = await get(app, path, viewer);
        expect(names(body, "devuser")).toBe(true);
        expect(names(body, "frienduser")).toBe(true);
      }
    }
  });
});

describe("lists across a block", () => {
  const listed = () =>
    seed({
      games: [buildGame()],
      gameLists: [USER_A, USER_B, USER_C].map((user_id, i) => ({
        id: i + 1,
        user_id,
        name: `List ${i + 1}`,
        description: "",
        visibility: "everyone",
        colour: null,
        ranked: false,
        kind: "list",
        cover_game_ids: null,
        created_at: NOW,
        updated_at: NOW,
      })),
      gameListItems: [1, 2, 3].map((list_id) => ({
        list_id,
        game_id: 1,
        position: 0,
        added_at: NOW,
      })),
    });

  it.each(BOTH_WAYS)(
    "leaves the other's out of the popular ones and a game's, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({ seed: listed() });
      const popular = await get(app, "/lists/popular", viewer);
      expect(names(popular, hidden)).toBe(false);
      expect(popular.data).toHaveLength(2);
      expect(popular.meta.total).toBe(2);
      const forGame = await get(app, "/games/1/lists", viewer);
      expect(names(forGame, hidden)).toBe(false);
      expect(forGame).toHaveLength(2);
    },
  );

  it("fills the page rather than leaving a gap where one was", async () => {
    const { app } = buildTestApp({ seed: listed() });
    const body = await get(app, "/lists/popular?limit=2", USER_A);
    expect(body.data.map((l: { id: number }) => l.id)).toEqual([3, 1]);
  });

  it("answers as if the other's list weren't there when opened", async () => {
    const { app } = buildTestApp({ seed: listed() });
    for (const [id, viewer] of [
      [2, USER_A],
      [1, USER_B],
    ] as const) {
      const res = await request(app)
        .get(`/api/v1/lists/${id}`)
        .set("Authorization", authHeader(viewer));
      expect(res.status).toBe(404);
    }
  });

  it("shows everyone's to a signed-out visitor", async () => {
    const { app } = buildTestApp({ seed: listed() });
    expect((await get(app, "/lists/popular")).data).toHaveLength(3);
    expect(await get(app, "/games/1/lists")).toHaveLength(3);
  });
});

describe("the most loved Gaming 25s across a block", () => {
  const loved = () => {
    const users = [USER_A, USER_B, USER_C];
    return seed({
      games: [buildGame()],
      gaming25s: users.map((user_id) => ({
        user_id,
        created_at: NOW,
        updated_at: NOW,
      })),
      gaming25Picks: users.flatMap((user_id) =>
        GAMING_25_CATEGORIES.slice(0, 5).map(({ key }) => ({
          user_id,
          category: key,
          game_id: 1,
          updated_at: NOW,
        })),
      ),
    });
  };

  it.each(BOTH_WAYS)(
    "leaves the other's out and fills their place, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({ seed: loved() });
      const body = await get(app, "/gaming-25/most-loved?limit=2", viewer);
      expect(names(body, hidden)).toBe(false);
      expect(body).toHaveLength(2);
    },
  );

  it("shows everyone's to a signed-out visitor", async () => {
    const { app } = buildTestApp({ seed: loved() });
    expect(await get(app, "/gaming-25/most-loved?limit=3")).toHaveLength(3);
  });
});

describe("someone else's friends across a block", () => {
  it.each(BOTH_WAYS)(
    "leaves the other out of a mutual friend's, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({
        seed: seed({
          friendships: [USER_A, USER_B].map((user_a_id) =>
            buildFriendship({
              user_a_id,
              user_b_id: USER_C,
              requested_by: user_a_id,
              status: "accepted",
            }),
          ),
        }),
      });
      const body = await get(app, "/users/thirduser/friends", viewer);
      expect(names(body, hidden)).toBe(false);
      expect(body.data).toHaveLength(1);
      expect((await get(app, "/users/thirduser/friends")).data).toHaveLength(2);
    },
  );
});

describe("community cards across a block", () => {
  // C's thread, with all three in it, and one of A's and of B's that C
  // answered.
  const talk = () =>
    seed({
      communityThreads: [
        buildThread({ id: 1, author_id: USER_C, title: "C's thread" }),
        buildThread({ id: 2, author_id: USER_A, title: "devuser's thread" }),
        buildThread({ id: 3, author_id: USER_B, title: "frienduser's thread" }),
      ],
      communityMessages: [
        ...[USER_C, USER_A, USER_B].map((author_id, i) =>
          buildMessage({
            id: i + 1,
            thread_id: i + 1,
            author_id,
            is_opening: true,
            created_at: new Date().toISOString(),
          }),
        ),
        ...[
          [1, USER_A],
          [1, USER_B],
          [2, USER_C],
          [3, USER_C],
        ].map(([thread_id, author_id], i) =>
          buildMessage({
            id: i + 10,
            thread_id: thread_id as number,
            author_id: author_id as string,
            created_at: new Date().toISOString(),
          }),
        ),
      ],
    });

  it.each(BOTH_WAYS)(
    "leaves the other's face off every card, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({ seed: talk() });
      const list = await get(app, "/community/threads", viewer);
      const trending = await get(app, "/community/trending", viewer);
      const opened = await get(app, "/community/threads/1", viewer);
      const part = await get(app, "/community/threads/1?limit=10", viewer);
      for (const body of [list, trending, opened, part]) {
        expect(names(body, hidden)).toBe(false);
      }
      const inList = list.data.find((t: { id: number }) => t.id === 1);
      for (const card of [inList, opened.thread, part.thread]) {
        expect(card.contributors).toHaveLength(2);
        // As many as there are faces, or they'd come back as a "+1".
        expect(card.contributorCount).toBe(2);
      }
    },
  );

  it.each(BOTH_WAYS)(
    "leaves out anyone's reply in the other's thread, for %s",
    async (_, viewer, hidden) => {
      const { app } = buildTestApp({ seed: talk() });
      const body = await get(app, "/community/latest", viewer);
      expect(names(body, hidden)).toBe(false);
      expect(body.length).toBeGreaterThan(0);
    },
  );

  it("shows every face to anyone else", async () => {
    const { app } = buildTestApp({ seed: talk() });
    for (const viewer of [undefined, USER_C]) {
      const { thread } = await get(app, "/community/threads/1", viewer);
      expect(thread.contributors).toHaveLength(3);
      expect(thread.contributorCount).toBe(3);
    }
  });

  it.each(BOTH_WAYS)(
    "still shows the patch notes the other wrote, for %s",
    async (_, viewer, author) => {
      const { app } = buildTestApp({
        seed: seed({
          communityThreads: [
            buildThread({
              id: 9,
              subject_kind: "patch_notes",
              game_id: null,
              author_id: author,
            }),
          ],
          communityMessages: [
            buildMessage({
              id: 90,
              thread_id: 9,
              author_id: author,
              is_opening: true,
            }),
            buildMessage({ id: 91, thread_id: 9, author_id: author }),
          ],
        }),
      });
      for (const path of ["", "?limit=10"]) {
        const body = await get(app, `/community/threads/9${path}`, viewer);
        expect(body.messages.map((m: { id: number }) => m.id)).toEqual([
          90, 91,
        ]);
      }
      const reacted = await request(app)
        .post("/api/v1/community/messages/91/vote")
        .set("Authorization", authHeader(viewer));
      expect(reacted.status).toBe(200);
    },
  );

  it("tells nobody about a thread the block keeps from them", async () => {
    const { app, state, email } = buildTestApp({
      seed: {
        ...talk(),
        // Both follow the other's thread from before the block.
        threadFollows: [
          { user_id: USER_A, thread_id: 3, following: true },
          { user_id: USER_B, thread_id: 2, following: true },
        ],
      },
    });
    for (const thread of [2, 3]) {
      const res = await request(app)
        .post(`/api/v1/community/threads/${thread}/messages`)
        .set("Authorization", authHeader(USER_C))
        .send({ body: doc("Hello") });
      expect(res.status).toBe(201);
    }
    await email.flush();
    // Each thread's author hears about their own, and only that.
    const told = state.notifications.map((n) => [
      n.user_id,
      (n.data as { threadId: number }).threadId,
    ]);
    expect(told.sort()).toEqual([
      [USER_A, 2],
      [USER_B, 3],
    ]);
  });
});

describe("the bell across a block", () => {
  const rows = (user_id: string, other: string) => [
    buildNotification({
      id: 1,
      user_id,
      kind: "friend_accepted",
      actor_id: other,
      dedupe_key: "one",
      read_at: null,
    }),
    buildNotification({
      id: 2,
      user_id,
      kind: "friend_accepted",
      actor_id: USER_C,
      dedupe_key: "two",
      read_at: null,
    }),
    // One with nobody behind it.
    buildNotification({
      id: 3,
      user_id,
      kind: "welcome",
      actor_id: null,
      dedupe_key: "three",
      read_at: null,
    }),
  ];

  it.each([
    ["the blocked", USER_A, USER_B, "frienduser"],
    ["the blocker", USER_B, USER_A, "devuser"],
  ] as const)(
    "hides what the other raised before it, from the counts too, for %s",
    async (_, viewer, other, hidden) => {
      const { app } = buildTestApp({
        seed: seed({ notifications: rows(viewer, other) }),
      });
      const body = await get(app, "/me/notifications", viewer);
      expect(names(body, hidden)).toBe(false);
      expect(body.data.map((n: { id: number }) => n.id).sort()).toEqual([2, 3]);
      expect(body.meta.total).toBe(2);
      expect(body).toMatchObject({ unread: 2, unseen: 2, unreadRows: 2 });
    },
  );

  it("gives it back once unblocked", async () => {
    const { app } = buildTestApp({
      seed: seed({ notifications: rows(USER_B, USER_A) }),
    });
    await request(app)
      .delete(`/api/v1/me/blocks/${USER_A}`)
      .set("Authorization", authHeader(USER_B));
    const body = await get(app, "/me/notifications", USER_B);
    expect(names(body, "devuser")).toBe(true);
    expect(body.unread).toBe(3);
  });
});

describe("the fans of a game", () => {
  it("answers the same whoever asks: the browser leaves out who you've blocked", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const anyone = await get(app, "/games/1/fans");
    expect(await get(app, "/games/1/fans", USER_A)).toEqual(anyone);
  });
});
