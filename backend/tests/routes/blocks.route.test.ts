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
  buildGameLog,
  buildMessage,
  buildProfile,
  buildReview,
  buildThread,
  doc,
} from "../helpers/fixtures.js";

const USER_C = "33333333-3333-3333-3333-333333333333";
const NOW = new Date().toISOString();

/** USER_B has blocked USER_A. */
const blockedSeed = () => ({
  ...baseSeed(),
  blocks: [{ blocker_id: USER_B, blocked_id: USER_A, created_at: NOW }],
});

const block = (app: Parameters<typeof request>[0], by: string, who: string) =>
  request(app)
    .post("/api/v1/me/blocks")
    .set("Authorization", authHeader(by))
    .send({ userId: who });

describe("blocking", () => {
  it("ends the friendship and lists the person as blocked", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...baseSeed(),
        friendships: [buildFriendship({ status: "accepted" })],
      },
    });

    expect((await block(app, USER_A, USER_B)).status).toBe(204);
    expect(state.friendships).toHaveLength(0);

    const list = await request(app)
      .get("/api/v1/me/blocks")
      .set("Authorization", authHeader(USER_A));
    expect(
      list.body.data.map((b: { user: { id: string } }) => b.user.id),
    ).toEqual([USER_B]);
  });

  it("refuses to block yourself or someone who doesn't exist", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    expect((await block(app, USER_A, USER_A)).status).toBe(422);
    expect(
      (await block(app, USER_A, "44444444-4444-4444-4444-444444444444")).status,
    ).toBe(404);
  });

  it("needs a sign-in", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });
    const response = await request(app)
      .post("/api/v1/me/blocks")
      .send({ userId: USER_B });
    expect(response.status).toBe(401);
  });

  it("refuses a friend request either way round", async () => {
    const { app, state } = buildTestApp({ seed: blockedSeed() });
    for (const [from, to] of [
      [USER_A, USER_B],
      [USER_B, USER_A],
    ] as const) {
      const response = await request(app)
        .post("/api/v1/me/friends/requests")
        .set("Authorization", authHeader(from))
        .send({ userId: to });
      expect(response.status).toBe(404);
    }
    expect(state.friendships).toHaveLength(0);
  });

  it("lets them reach each other again once unblocked", async () => {
    const { app } = buildTestApp({ seed: blockedSeed() });
    await request(app)
      .delete(`/api/v1/me/blocks/${USER_A}`)
      .set("Authorization", authHeader(USER_B));
    const response = await request(app)
      .post("/api/v1/me/friends/requests")
      .set("Authorization", authHeader(USER_A))
      .send({ userId: USER_B });
    expect(response.status).toBe(201);
  });

  it("closes each one's profile to the other", async () => {
    const { app } = buildTestApp({ seed: blockedSeed() });
    for (const [viewer, owner] of [
      [USER_A, "frienduser"],
      [USER_B, "devuser"],
    ] as const) {
      const response = await request(app)
        .get(`/api/v1/users/${owner}/friends`)
        .set("Authorization", authHeader(viewer));
      expect(response.status).toBe(404);
    }
  });

  it("hides the blocker's profile from whoever they blocked", async () => {
    const { app } = buildTestApp({ seed: blockedSeed() });
    const blocked = await request(app)
      .get("/api/v1/profiles/frienduser")
      .set("Authorization", authHeader(USER_A));
    expect(blocked.status).toBe(404);

    const blocker = await request(app)
      .get("/api/v1/profiles/devuser")
      .set("Authorization", authHeader(USER_B));
    expect(blocker.status).toBe(200);
    expect(blocker.body.blockedByYou).toBe(true);

    const stranger = await request(app).get("/api/v1/profiles/devuser");
    expect(stranger.body.blockedByYou).toBeUndefined();
  });

  it("leaves each out of the other's search by name", async () => {
    const { app } = buildTestApp({ seed: blockedSeed() });
    const response = await request(app)
      .get("/api/v1/profiles?search=friend")
      .set("Authorization", authHeader(USER_A));
    expect(response.body.data).toEqual([]);
    const signedOut = await request(app).get("/api/v1/profiles?search=friend");
    expect(signedOut.body.data).toHaveLength(1);
  });

  describe("in the community", () => {
    const seed = () => ({
      ...blockedSeed(),
      communityThreads: [
        buildThread({ id: 1, author_id: USER_B, title: "B's thread" }),
        buildThread({ id: 2, author_id: USER_C, title: "C's thread" }),
      ],
      communityMessages: [
        buildMessage({
          id: 1,
          thread_id: 1,
          author_id: USER_B,
          is_opening: true,
        }),
        buildMessage({
          id: 2,
          thread_id: 2,
          author_id: USER_C,
          is_opening: true,
        }),
        buildMessage({ id: 3, thread_id: 2, author_id: USER_B }),
        buildMessage({ id: 4, thread_id: 2, author_id: USER_A }),
      ],
      communityVotes: [
        { message_id: 2, user_id: USER_B, reaction: "upvote" },
        { message_id: 2, user_id: USER_A, reaction: "upvote" },
      ],
      profiles: [
        ...baseSeed().profiles,
        buildProfile({ id: USER_C, username: "thirduser" }),
      ],
    });

    it("hides the other's threads from the list and from opening", async () => {
      const { app } = buildTestApp({ seed: seed() });
      const list = await request(app)
        .get("/api/v1/community/threads")
        .set("Authorization", authHeader(USER_A));
      expect(list.body.data.map((t: { id: number }) => t.id)).toEqual([2]);

      const open = await request(app)
        .get("/api/v1/community/threads/1")
        .set("Authorization", authHeader(USER_A));
      expect(open.status).toBe(404);
    });

    it("still shows them to everyone else", async () => {
      const { app } = buildTestApp({ seed: seed() });
      const open = await request(app)
        .get("/api/v1/community/threads/1")
        .set("Authorization", authHeader(USER_C));
      expect(open.status).toBe(200);
    });

    it("hides each one's replies and reactions from the other", async () => {
      const { app } = buildTestApp({ seed: seed() });
      for (const [viewer, hidden] of [
        [USER_A, USER_B],
        [USER_B, USER_A],
      ] as const) {
        const thread = await request(app)
          .get("/api/v1/community/threads/2")
          .set("Authorization", authHeader(viewer));
        const all = thread.body.messages.flatMap(
          (m: { author: { id: string } | null; replies?: unknown[] }) => [m],
        );
        expect(
          all.some(
            (m: { author: { id: string } | null }) => m.author?.id === hidden,
          ),
        ).toBe(false);
        const opening = thread.body.messages.find(
          (m: { id: number }) => m.id === 2,
        );
        expect(opening.voteCount).toBe(1);
      }
    });

    it("refuses a reply or a reaction to the other", async () => {
      const { app } = buildTestApp({ seed: seed() });
      const reply = await request(app)
        .post("/api/v1/community/threads/1/messages")
        .set("Authorization", authHeader(USER_A))
        .send({ body: doc("Hello") });
      const answer = await request(app)
        .post("/api/v1/community/threads/2/messages")
        .set("Authorization", authHeader(USER_A))
        .send({ body: doc("Hello"), parentId: 3 });
      const vote = await request(app)
        .post("/api/v1/community/messages/3/vote")
        .set("Authorization", authHeader(USER_A));
      for (const response of [reply, answer, vote])
        expect(response.status).toBe(404);
    });
  });
});

describe("reviews across a block", () => {
  // A's review is 1, B's 2 and C's 3, all of game 1 and all public.
  const seed = () => {
    const users = [USER_A, USER_B, USER_C];
    return {
      ...blockedSeed(),
      profiles: [
        ...baseSeed().profiles,
        buildProfile({ id: USER_C, username: "thirduser" }),
      ],
      gameLogs: users.map((user_id, i) =>
        buildGameLog({ id: i + 1, user_id, game_id: 1 }),
      ),
      reviews: users.map((user_id, i) =>
        buildReview({ id: i + 1, log_id: i + 1, user_id, game_id: 1 }),
      ),
    };
  };
  const read = (
    app: Parameters<typeof request>[0],
    path: string,
    viewer?: string,
  ) => {
    const asked = request(app).get(`/api/v1${path}`);
    return viewer ? asked.set("Authorization", authHeader(viewer)) : asked;
  };
  const idsOf = (body: { data: { id: number }[] }) =>
    body.data.map((r) => r.id).sort();

  it.each(["/games/1/reviews", "/reviews"])(
    "leaves each out of the other's %s, and out of the count",
    async (path) => {
      const { app } = buildTestApp({ seed: seed() });
      const blocked = await read(app, path, USER_A);
      expect(idsOf(blocked.body)).toEqual([1, 3]);
      expect(blocked.body.meta.total).toBe(2);
      const blocker = await read(app, path, USER_B);
      expect(idsOf(blocker.body)).toEqual([2, 3]);
      expect(blocker.body.meta.total).toBe(2);
    },
  );

  it("fills a page rather than leaving a gap where one was", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const pages = await Promise.all(
      [1, 2].map((page) => read(app, `/reviews?limit=1&page=${page}`, USER_A)),
    );
    expect(pages.flatMap((p) => idsOf(p.body)).sort()).toEqual([1, 3]);
  });

  it("answers as if the review weren't there when opened", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await read(app, "/reviews/2", USER_A)).status).toBe(404);
    expect((await read(app, "/reviews/1", USER_B)).status).toBe(404);
    expect((await read(app, "/reviews/1", USER_A)).status).toBe(200);
  });

  it("changes nothing for anyone else, signed out included", async () => {
    const { app } = buildTestApp({ seed: seed() });
    for (const viewer of [undefined, USER_C]) {
      expect(idsOf((await read(app, "/games/1/reviews", viewer)).body)).toEqual(
        [1, 2, 3],
      );
      expect((await read(app, "/reviews/2", viewer)).status).toBe(200);
    }
  });
});

describe("who may send a friend request", () => {
  const withSetting = (setting: string) => ({
    ...baseSeed(),
    profiles: [
      buildProfile(),
      buildProfile({
        id: USER_B,
        username: "frienduser",
        friend_requests_from: setting,
      }),
      buildProfile({ id: USER_C, username: "thirduser" }),
    ],
  });
  const send = (app: Parameters<typeof request>[0]) =>
    request(app)
      .post("/api/v1/me/friends/requests")
      .set("Authorization", authHeader(USER_A))
      .send({ userId: USER_B });

  it("refuses everyone when it's nobody", async () => {
    const { app, state } = buildTestApp({ seed: withSetting("nobody") });
    const response = await send(app);
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("requests_closed");
    expect(state.notifications).toHaveLength(0);
  });

  it("refuses a stranger when it's friends of friends", async () => {
    const { app } = buildTestApp({ seed: withSetting("friends_of_friends") });
    expect((await send(app)).status).toBe(403);
  });

  it("lets a friend of a friend through", async () => {
    const { app } = buildTestApp({
      seed: {
        ...withSetting("friends_of_friends"),
        friendships: [
          buildFriendship({
            user_a_id: USER_A,
            user_b_id: USER_C,
            requested_by: USER_A,
            status: "accepted",
          }),
          buildFriendship({
            user_a_id: USER_B,
            user_b_id: USER_C,
            requested_by: USER_B,
            status: "accepted",
          }),
        ],
      },
    });
    expect((await send(app)).status).toBe(201);
  });

  it("is saved from settings", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });
    const response = await request(app)
      .patch("/api/v1/profiles/me")
      .set("Authorization", authHeader(USER_A))
      .send({ friendRequestsFrom: "nobody" });
    expect(response.status).toBe(200);
    expect(response.body.friendRequestsFrom).toBe("nobody");
    expect(state.profiles[0]!.friend_requests_from).toBe("nobody");
  });
});

describe("a declined request", () => {
  const declined = () => ({
    ...baseSeed(),
    friendships: [buildFriendship({ status: "declined" })],
  });

  it("can't simply be sent again", async () => {
    const { app, state } = buildTestApp({ seed: declined() });
    const response = await request(app)
      .post("/api/v1/me/friends/requests")
      .set("Authorization", authHeader(USER_A))
      .send({ userId: USER_B });
    expect(response.status).toBe(409);
    expect(state.notifications).toHaveLength(0);
  });

  it("still reads as sent to its sender, and as nothing to whoever declined it", async () => {
    const { app } = buildTestApp({ seed: declined() });
    const sender = await request(app)
      .get("/api/v1/me/friends")
      .set("Authorization", authHeader(USER_A));
    expect(sender.body.data[0].status).toBe("request-sent");
    const decliner = await request(app)
      .get("/api/v1/me/friends")
      .set("Authorization", authHeader(USER_B));
    expect(decliner.body.data).toHaveLength(0);
  });

  it("stays declined when its sender withdraws it", async () => {
    const { app, state } = buildTestApp({ seed: declined() });
    const response = await request(app)
      .delete(`/api/v1/me/friends/${USER_B}`)
      .set("Authorization", authHeader(USER_A));
    expect(response.status).toBe(204);
    expect(state.friendships[0]!.status).toBe("declined");
  });

  it("lets whoever declined it send one of their own", async () => {
    const { app, state } = buildTestApp({ seed: declined() });
    const response = await request(app)
      .post("/api/v1/me/friends/requests")
      .set("Authorization", authHeader(USER_B))
      .send({ userId: USER_A });
    expect(response.status).toBe(201);
    expect(state.friendships[0]).toMatchObject({
      status: "pending",
      requested_by: USER_B,
    });
  });
});

describe("new this week", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  const joined = (id: string, username: string, days: number, more = {}) =>
    buildProfile({
      id,
      username,
      created_at: ago(days),
      onboarded_at: ago(days),
      ...more,
    });
  const seed = () => ({
    ...baseSeed(),
    profiles: [
      buildProfile(),
      joined(USER_B, "frienduser", 1),
      joined(USER_C, "newpublic", 2),
      joined("44444444-4444-4444-4444-444444444444", "newprivate", 2, {
        profile_visibility: "private",
      }),
      joined("55555555-5555-5555-5555-555555555555", "newfriendsonly", 2, {
        profile_visibility: "friends",
      }),
      joined("66666666-6666-6666-6666-666666666666", "lastmonth", 30),
      joined("77777777-7777-7777-7777-777777777777", "notfinished", 1, {
        onboarded_at: null,
      }),
      joined("88888888-8888-8888-8888-888888888888", "blockedme", 1),
    ],
    friendships: [buildFriendship({ status: "accepted" })],
    blocks: [
      {
        blocker_id: "88888888-8888-8888-8888-888888888888",
        blocked_id: USER_A,
        created_at: NOW,
      },
    ],
  });

  it("shows only public newcomers from this week, leaving out friends and blocks", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .get("/api/v1/me/friends/new")
      .set("Authorization", authHeader(USER_A));
    expect(
      response.body.data.map(
        (m: { user: { username: string } }) => m.user.username,
      ),
    ).toEqual(["newpublic"]);
  });

  it("needs a sign-in", async () => {
    const { app } = buildTestApp({ seed: seed() });
    expect((await request(app).get("/api/v1/me/friends/new")).status).toBe(401);
  });
});
