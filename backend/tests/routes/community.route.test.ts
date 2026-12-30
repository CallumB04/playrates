import { describe, expect, it } from "vitest";
import request from "supertest";
import { isWebp } from "@playrates/shared";
import { realJpeg, webpWithPayload } from "../helpers/webp.js";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildGame,
  buildMessage,
  buildProfile,
  buildThread,
  doc,
} from "../helpers/fixtures.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";
const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY_MS).toISOString();
const IMAGE_URL = `https://test.supabase.co/storage/v1/object/public/community-images/${USER_A}/1.webp`;

/** A game thread opened by USER_A, and the patch notes opened by the admin. */
const communitySeed = () => {
  const seed = baseSeed();
  return {
    ...seed,
    profiles: [
      ...seed.profiles,
      buildProfile({ id: ADMIN, username: "admin", is_admin: true }),
    ],
    communityThreads: [
      buildThread(),
      buildThread({
        id: 2,
        subject_kind: "patch_notes",
        game_id: null,
        title: "PlayRates patch notes",
        author_id: ADMIN,
      }),
    ],
    communityMessages: [
      buildMessage({ id: 1, is_opening: true }),
      buildMessage({
        id: 2,
        thread_id: 2,
        author_id: ADMIN,
        is_opening: true,
        body: {
          type: "doc",
          content: [
            {
              type: "heading",
              attrs: { level: 1 },
              content: [{ type: "text", text: "v1.0 Launch" }],
            },
          ],
        },
      }),
    ],
  };
};

describe("community threads", () => {
  it("opens a thread on a game with its first message", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set("Authorization", authHeader(USER_A))
      .send({
        subject: { kind: "game", gameId: 1 },
        title: "  Is the DLC worth it?  ",
        body: doc("Thinking of picking up Blood and Wine."),
      });

    expect(response.status).toBe(201);
    expect(response.body.thread.title).toBe("Is the DLC worth it?");
    expect(response.body.thread.subject).toMatchObject({
      kind: "game",
      game: { id: 1, title: "The Witcher 3: Wild Hunt" },
    });
    expect(response.body.messages).toHaveLength(1);
    expect(response.body.messages[0].isOpening).toBe(true);
    expect(state.communityMessages).toHaveLength(1);
  });

  it("refuses a thread on a game that does not exist", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set("Authorization", authHeader(USER_A))
      .send({
        subject: { kind: "game", gameId: 999 },
        title: "Hello",
        body: doc(),
      });

    expect(response.status).toBe(404);
    expect(state.communityThreads).toHaveLength(0);
  });

  it("will not open a thread as patch notes", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set("Authorization", authHeader(ADMIN))
      .send({ subject: { kind: "patch_notes" }, title: "Sneaky", body: doc() });

    expect(response.status).toBe(422);
  });

  it("refuses an empty first message", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set("Authorization", authHeader(USER_A))
      .send({
        subject: { kind: "game", gameId: 1 },
        title: "Hello",
        body: { type: "doc", content: [{ type: "paragraph" }] },
      });

    expect(response.status).toBe(422);
  });

  it("requires a session to post", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .send({
        subject: { kind: "game", gameId: 1 },
        title: "Hello",
        body: doc(),
      });

    expect(response.status).toBe(401);
  });

  it("lists game threads with their tallies, leaving patch notes out", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({ id: 3, author_id: USER_B }),
          buildMessage({ id: 4, author_id: USER_B }),
          buildMessage({
            id: 5,
            author_id: USER_A,
            deleted_at: daysAgo(0),
            body: null,
          }),
        ],
      },
    });

    const response = await request(app).get("/api/v1/community/threads");

    expect(response.status).toBe(200);
    expect(response.body.meta.total).toBe(1);
    const [card] = response.body.data;
    expect(card.messageCount).toBe(3);
    expect(card.contributorCount).toBe(2);
    expect(card.contributors).toHaveLength(2);
  });

  it("filters the list to one game", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        games: [
          ...seed.games,
          buildGame({ id: 2, slug: "portal", title: "Portal" }),
        ],
        communityThreads: [
          ...seed.communityThreads,
          buildThread({ id: 3, game_id: 2 }),
        ],
      },
    });

    const response = await request(app).get(
      "/api/v1/community/threads?gameId=2",
    );

    expect(response.body.data.map((t: { id: number }) => t.id)).toEqual([3]);
  });
});

describe("threads about an adult game", () => {
  /** Thread 1 is about game 1, made adult; USER_B can be opted in. */
  const adultSeed = (optedIn = false) => {
    const seed = communitySeed();
    return {
      ...seed,
      games: [buildGame({ has_sexual_content: true })],
      profiles: seed.profiles.map((p) =>
        p.id === USER_B ? { ...p, show_sexual_content: optedIn } : p,
      ),
    };
  };

  it("keeps them off every list, a game's and a person's included", async () => {
    const { app } = buildTestApp({ seed: adultSeed() });
    const front = await request(app).get("/api/v1/community/threads");
    const profile = await request(app).get(
      "/api/v1/community/threads?participant=devuser",
    );
    const own = await request(app).get("/api/v1/community/threads?gameId=1");

    expect(front.body.data).toHaveLength(0);
    expect(profile.body.data).toHaveLength(0);
    // The game itself is missing to them, so its threads are too.
    expect(own.status).toBe(404);
  });

  it("can't be opened, answered or reacted to without choosing to see them", async () => {
    const { app } = buildTestApp({ seed: adultSeed() });
    const signedOut = await request(app).get("/api/v1/community/threads/1");
    const signedIn = await request(app)
      .get("/api/v1/community/threads/1")
      .set("Authorization", authHeader(USER_B));
    const reply = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({ body: doc("Hello") });
    const vote = await request(app)
      .post("/api/v1/community/messages/1/vote")
      .set("Authorization", authHeader(USER_B));
    const start = await request(app)
      .post("/api/v1/community/threads")
      .set("Authorization", authHeader(USER_B))
      .send({
        subject: { kind: "game", gameId: 1 },
        title: "A new one",
        body: doc("Hello"),
      });

    for (const response of [signedOut, signedIn, reply, vote, start])
      expect(response.status).toBe(404);
  });

  it("opens them to someone who has chosen to see them", async () => {
    const { app } = buildTestApp({ seed: adultSeed(true) });
    const as = (req: request.Test) =>
      req.set("Authorization", authHeader(USER_B));
    expect(
      (await as(request(app).get("/api/v1/community/threads/1"))).status,
    ).toBe(200);
    expect(
      (await as(request(app).get("/api/v1/community/threads?gameId=1"))).body
        .data,
    ).toHaveLength(1);
    expect(
      (
        await as(
          request(app)
            .post("/api/v1/community/threads/1/messages")
            .send({ body: doc("Hello") }),
        )
      ).status,
    ).toBe(201);
  });
});

describe("community replies", () => {
  it("nests a reply to a reply under the same parent", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({ id: 3, author_id: USER_B, created_at: daysAgo(1) }),
          buildMessage({ id: 4, parent_id: 3, created_at: daysAgo(1) }),
        ],
      },
    });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({ body: doc("Agreed."), parentId: 4 });

    expect(response.status).toBe(201);
    expect(response.body.parentId).toBe(3);

    const thread = await request(app).get("/api/v1/community/threads/1");
    const top = thread.body.messages.find((m: { id: number }) => m.id === 3);
    expect(top.replies.map((r: { id: number }) => r.id)).toEqual([
      4,
      response.body.id,
    ]);
  });

  it("makes a reply to the opening message a top-level one", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({ body: doc(), parentId: 1 });

    expect(response.body.parentId).toBeNull();
  });

  it("refuses a parent from another thread", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({ body: doc(), parentId: 2 });

    expect(response.status).toBe(404);
  });

  it("lets an author edit and delete their own reply", async () => {
    const seed = communitySeed();
    const { app, state } = buildTestApp({
      seed: {
        ...seed,
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({ id: 3, author_id: USER_B }),
        ],
      },
    });

    const edited = await request(app)
      .patch("/api/v1/community/messages/3")
      .set("Authorization", authHeader(USER_B))
      .send({ body: doc("On reflection.") });
    expect(edited.status).toBe(200);
    expect(edited.body.editedAt).not.toBeNull();

    const deleted = await request(app)
      .delete("/api/v1/community/messages/3")
      .set("Authorization", authHeader(USER_B));
    expect(deleted.status).toBe(204);
    expect(
      state.communityMessages.find((m) => m.id === 3)?.deleted_at,
    ).not.toBeNull();
  });

  it("refuses to edit or delete someone else's reply", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({ id: 3, author_id: USER_B }),
        ],
      },
    });

    const edit = await request(app)
      .patch("/api/v1/community/messages/3")
      .set("Authorization", authHeader(USER_A))
      .send({ body: doc() });
    const remove = await request(app)
      .delete("/api/v1/community/messages/3")
      .set("Authorization", authHeader(USER_A));

    expect(edit.status).toBe(403);
    expect(remove.status).toBe(403);
  });

  it("lets an admin delete anyone's reply", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({ id: 3, author_id: USER_B }),
        ],
      },
    });

    const response = await request(app)
      .delete("/api/v1/community/messages/3")
      .set("Authorization", authHeader(ADMIN));

    expect(response.status).toBe(204);
  });

  it("keeps a deleted reply's place while it has answers", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({
            id: 3,
            author_id: USER_B,
            deleted_at: daysAgo(0),
            body: null,
          }),
          buildMessage({ id: 4, parent_id: 3 }),
          buildMessage({
            id: 5,
            author_id: USER_B,
            deleted_at: daysAgo(0),
            body: null,
          }),
        ],
      },
    });

    const response = await request(app).get("/api/v1/community/threads/1");

    const ids = response.body.messages.map((m: { id: number }) => m.id);
    expect(ids).toEqual([1, 3]);
    expect(response.body.messages[1]).toMatchObject({
      deleted: true,
      body: null,
      author: null,
    });
  });
});

describe("the opening message", () => {
  it("cannot be edited or deleted by its author", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const edit = await request(app)
      .patch("/api/v1/community/messages/1")
      .set("Authorization", authHeader(USER_A))
      .send({ body: doc("Rewriting history.") });
    const remove = await request(app)
      .delete("/api/v1/community/messages/1")
      .set("Authorization", authHeader(USER_A));

    expect(edit.status).toBe(403);
    expect(remove.status).toBe(403);
  });

  it("goes with its thread, which only an admin can remove", async () => {
    const { app, state } = buildTestApp({ seed: communitySeed() });

    const byAuthor = await request(app)
      .delete("/api/v1/community/threads/1")
      .set("Authorization", authHeader(USER_A));
    expect(byAuthor.status).toBe(403);

    const byAdmin = await request(app)
      .delete("/api/v1/community/threads/1")
      .set("Authorization", authHeader(ADMIN));
    expect(byAdmin.status).toBe(204);
    expect(state.communityThreads.map((t) => t.id)).toEqual([2]);
    expect(state.communityMessages.some((m) => m.thread_id === 1)).toBe(false);
  });

  it("reports what the viewer may do", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const asAuthor = await request(app)
      .get("/api/v1/community/threads/1")
      .set("Authorization", authHeader(USER_A));
    const asAdmin = await request(app)
      .get("/api/v1/community/threads/1")
      .set("Authorization", authHeader(ADMIN));

    expect(asAuthor.body.messages[0]).toMatchObject({
      canEdit: false,
      canDelete: false,
    });
    expect(asAuthor.body.canDeleteThread).toBe(false);
    expect(asAdmin.body.canDeleteThread).toBe(true);
  });
});

describe("patch notes", () => {
  it("summarises the newest entry by its heading", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app).get("/api/v1/community/patch-notes");

    expect(response.status).toBe(200);
    expect(response.body.thread.subject).toEqual({ kind: "patch_notes" });
    expect(response.body.latest.title).toBe("v1.0 Launch");
  });

  it("takes no posts from anyone but an admin", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/2/messages")
      .set("Authorization", authHeader(USER_A))
      .send({ body: doc("First!") });

    expect(response.status).toBe(403);
  });

  it("takes entries from an admin, but not replies", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const entry = await request(app)
      .post("/api/v1/community/threads/2/messages")
      .set("Authorization", authHeader(ADMIN))
      .send({ body: doc("v1.1") });
    const reply = await request(app)
      .post("/api/v1/community/threads/2/messages")
      .set("Authorization", authHeader(ADMIN))
      .send({ body: doc("v1.1"), parentId: 2 });

    expect(entry.status).toBe(201);
    expect(reply.status).toBe(422);
  });

  it("lets the admin rewrite the placeholder but never delete the thread", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const edit = await request(app)
      .patch("/api/v1/community/messages/2")
      .set("Authorization", authHeader(ADMIN))
      .send({ body: doc("The real notes.") });
    const remove = await request(app)
      .delete("/api/v1/community/threads/2")
      .set("Authorization", authHeader(ADMIN));

    expect(edit.status).toBe(200);
    expect(remove.status).toBe(403);
  });

  it("lets the admin delete any entry, the first one included", async () => {
    const { app, state } = buildTestApp({ seed: communitySeed() });

    const byUser = await request(app)
      .delete("/api/v1/community/messages/2")
      .set("Authorization", authHeader(USER_A));
    const byAdmin = await request(app)
      .delete("/api/v1/community/messages/2")
      .set("Authorization", authHeader(ADMIN));

    expect(byUser.status).toBe(403);
    expect(byAdmin.status).toBe(204);
    expect(state.communityThreads.map((t) => t.id)).toContain(2);

    const summary = await request(app).get("/api/v1/community/patch-notes");
    expect(summary.body.latest).toBeNull();
  });

  it("can be upvoted by anyone signed in", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/messages/2/vote")
      .set("Authorization", authHeader(USER_A));

    expect(response.body).toMatchObject({ voteCount: 1, votedByViewer: true });
  });

  it("tells a non-admin they cannot post", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const user = await request(app)
      .get("/api/v1/community/threads/2")
      .set("Authorization", authHeader(USER_A));
    const admin = await request(app)
      .get("/api/v1/community/threads/2")
      .set("Authorization", authHeader(ADMIN));

    expect(user.body.canPost).toBe(false);
    expect(admin.body.canPost).toBe(true);
    expect(admin.body.messages[0].canEdit).toBe(true);
  });
});

describe("community votes", () => {
  it("toggles a vote on and off", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });
    const vote = () =>
      request(app)
        .post("/api/v1/community/messages/1/vote")
        .set("Authorization", authHeader(USER_B));

    expect((await vote()).body).toMatchObject({
      voteCount: 1,
      votedByViewer: true,
    });
    expect((await vote()).body).toMatchObject({
      voteCount: 0,
      votedByViewer: false,
    });
  });

  it("refuses a vote on your own message", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/messages/1/vote")
      .set("Authorization", authHeader(USER_A));

    expect(response.status).toBe(403);
  });
});

describe("trending", () => {
  it("ranks by messages in the last fourteen days, then fills to three from the busiest", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityThreads: [
          ...seed.communityThreads,
          buildThread({ id: 3, title: "Old and busy" }),
          buildThread({ id: 4, title: "Quiet" }),
        ],
        communityMessages: [
          // thread 1: the opening plus two recent
          buildMessage({ id: 1, is_opening: true, created_at: daysAgo(20) }),
          buildMessage({ id: 10, created_at: daysAgo(1) }),
          buildMessage({ id: 11, created_at: daysAgo(2) }),
          // thread 3: five messages, all outside the window
          ...[20, 21, 22, 23, 24].map((id) =>
            buildMessage({ id, thread_id: 3, created_at: daysAgo(15) }),
          ),
          // thread 4: one recent
          buildMessage({ id: 30, thread_id: 4, created_at: daysAgo(3) }),
          // patch notes never trend, however busy
          ...[40, 41, 42].map((id) =>
            buildMessage({
              id,
              thread_id: 2,
              author_id: ADMIN,
              created_at: daysAgo(0),
            }),
          ),
        ],
      },
    });

    const response = await request(app).get("/api/v1/community/trending");

    // Old and busy trails the two with recent messages: it only fills.
    expect(response.body.map((t: { id: number }) => t.id)).toEqual([1, 4, 3]);
    expect(response.body[0]).toMatchObject({
      rank: 1,
      recentMessageCount: 2,
      messageCount: 3,
    });
    expect(response.body[2]).toMatchObject({
      rank: 3,
      recentMessageCount: 0,
      messageCount: 5,
    });
    expect(response.body[0].activity).toHaveLength(14);
    expect(
      response.body[0].activity.reduce((a: number, b: number) => a + b, 0),
    ).toBe(2);
  });
});

describe("trending in a quiet fortnight", () => {
  const quietSeed = (adultThree = false) => {
    const seed = communitySeed();
    const old = (id: number, threadId: number) =>
      buildMessage({ id, thread_id: threadId, created_at: daysAgo(30) });
    return {
      ...seed,
      games: [
        buildGame(),
        buildGame({ id: 2, has_sexual_content: adultThree }),
      ],
      communityThreads: [
        buildThread({ id: 1 }),
        buildThread({
          id: 2,
          subject_kind: "patch_notes",
          game_id: null,
          author_id: ADMIN,
        }),
        buildThread({ id: 3, game_id: 2 }),
        buildThread({ id: 4 }),
        buildThread({ id: 5 }),
      ],
      communityMessages: [
        old(1, 1),
        ...[10, 11, 12].map((id) => old(id, 3)),
        ...[20, 21].map((id) => old(id, 4)),
        old(30, 5),
        // patch notes are busiest of all, and still never trend
        ...[40, 41, 42, 43, 44].map((id) => old(id, 2)),
      ],
    };
  };

  it("shows the three busiest threads ever when nothing is recent", async () => {
    const { app } = buildTestApp({ seed: quietSeed() });

    const response = await request(app).get("/api/v1/community/trending");

    expect(response.body.map((t: { id: number }) => t.id)).toEqual([3, 4, 1]);
    expect(response.body.map((t: { rank: number }) => t.rank)).toEqual([
      1, 2, 3,
    ]);
  });

  it("asks for no more than the caller wanted", async () => {
    const { app } = buildTestApp({ seed: quietSeed() });

    const response = await request(app).get(
      "/api/v1/community/trending?limit=1",
    );

    expect(response.body.map((t: { id: number }) => t.id)).toEqual([3]);
  });

  it("keeps an adult game's thread out of the fill for someone who hasn't opted in", async () => {
    const { app } = buildTestApp({ seed: quietSeed(true) });

    const response = await request(app).get("/api/v1/community/trending");

    expect(response.body.map((t: { id: number }) => t.id)).toEqual([4, 1, 5]);
  });
});

describe("a thread's game", () => {
  it("brings its wide art for a backdrop, or its cover where it has none", async () => {
    const seed = communitySeed();
    const art = async (banner: string | null) => {
      const { app } = buildTestApp({
        seed: {
          ...seed,
          games: [
            buildGame({
              cover_url: "https://img.test/cover.jpg",
              banner_url: banner,
            }),
          ],
          communityMessages: [buildMessage({ id: 10, created_at: daysAgo(1) })],
        },
      });
      const [thread] = (await request(app).get("/api/v1/community/trending"))
        .body;
      return thread.subject.game.artworkUrl;
    };

    expect(await art("https://img.test/banner.jpg")).toBe(
      "https://img.test/banner.jpg",
    );
    expect(await art(null)).toBe("https://img.test/cover.jpg");
  });
});

describe("how a thread opens", () => {
  it("is on the list with its spoilers covered, and not once it's deleted", async () => {
    const seed = communitySeed();
    const text = (value: string, spoiler = false) => ({
      type: "text",
      text: value,
      ...(spoiler && { marks: [{ type: "spoiler" }] }),
    });
    const first = async (deleted_at: string | null) => {
      const { app } = buildTestApp({
        seed: {
          ...seed,
          communityMessages: [
            buildMessage({
              id: 10,
              is_opening: true,
              deleted_at,
              body: {
                type: "doc",
                content: [
                  {
                    type: "paragraph",
                    content: [text("I can’t believe "), text("she dies", true)],
                  },
                ],
              },
            }),
          ],
        },
      });
      return (await request(app).get("/api/v1/community/threads")).body.data[0]
        .excerpt;
    };
    const excerpt = await first(null);
    expect(excerpt).toContain("I can’t believe");
    expect(excerpt).not.toContain("she dies");
    expect(await first(daysAgo(0))).toBeUndefined();
  });
});

describe("a trending game's wide art", () => {
  it("says when the game is rated for adults", async () => {
    const seed = communitySeed();
    const mature = async (ratings: object) => {
      const { app } = buildTestApp({
        seed: {
          ...seed,
          games: [buildGame(ratings)],
          communityMessages: [buildMessage({ id: 10, created_at: daysAgo(1) })],
        },
      });
      return (await request(app).get("/api/v1/community/trending")).body[0]
        .subject.game.mature;
    };
    expect(await mature({ pegi_rating: "18" })).toBe(true);
    expect(await mature({ esrb_rating: "Mature" })).toBe(true);
    expect(await mature({ esrb_rating: "Teen", pegi_rating: "12" })).toBe(
      false,
    );
  });
});

describe("the thread list filtered to one person", () => {
  it("keeps only threads they started or replied to, with the total", async () => {
    const seed = communitySeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        communityThreads: [
          ...seed.communityThreads,
          buildThread({ id: 3 }),
          buildThread({ id: 4 }),
        ],
        communityMessages: [
          ...seed.communityMessages,
          buildMessage({ id: 10, thread_id: 3, author_id: USER_B }),
          // a deleted reply is not a contribution
          buildMessage({
            id: 11,
            thread_id: 4,
            author_id: USER_B,
            deleted_at: daysAgo(0),
            body: null,
          }),
        ],
      },
    });

    const response = await request(app).get(
      "/api/v1/community/threads?participant=frienduser",
    );

    expect(response.status).toBe(200);
    expect(response.body.data.map((t: { id: number }) => t.id)).toEqual([3]);
    expect(response.body.meta.total).toBe(1);
  });

  it("is a 404 for someone who does not exist", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app).get(
      "/api/v1/community/threads?participant=nobody",
    );

    expect(response.status).toBe(404);
  });

  it("leaves the patch notes off, so an admin's profile doesn't list them", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app).get(
      "/api/v1/community/threads?participant=admin",
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });
});

describe("what one person has said", () => {
  const url = "/api/v1/community/replies?username=devuser";
  const ids = (body: { data: { id: number }[] }) => body.data.map((r) => r.id);
  const seed = () => {
    const base = communitySeed();
    return {
      ...base,
      games: [
        ...base.games,
        buildGame({ id: 90, title: "Adults", has_sexual_content: true }),
      ],
      communityThreads: [
        ...base.communityThreads,
        buildThread({ id: 3, author_id: USER_B, title: "Best ending?" }),
        buildThread({ id: 4, author_id: USER_A, game_id: 90 }),
      ],
      communityMessages: [
        buildMessage({ id: 1, is_opening: true, created_at: daysAgo(9) }),
        buildMessage({ id: 10, thread_id: 3, created_at: daysAgo(3) }),
        buildMessage({ id: 11, thread_id: 3, created_at: daysAgo(1) }),
        buildMessage({ id: 12, thread_id: 3, author_id: USER_B }),
        buildMessage({ id: 13, thread_id: 3, deleted_at: daysAgo(0) }),
        buildMessage({ id: 14, thread_id: 4, created_at: daysAgo(2) }),
        buildMessage({ id: 15, thread_id: 2, created_at: daysAgo(2) }),
      ],
    };
  };

  it("lists it newest first, two in one thread as two, with the thread each is in", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const { body, status } = await request(app).get(url);
    expect(status).toBe(200);
    // Not a deleted one, the patch notes or an adult game's.
    expect(ids(body)).toEqual([11, 10, 1]);
    expect(body.meta.total).toBe(3);
    expect(body.data[0]).toMatchObject({
      isOpening: false,
      thread: { id: 3, title: "Best ending?" },
    });
    expect(body.data[2].isOpening).toBe(true);
  });

  it("gives a page at a time", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const { body } = await request(app).get(`${url}&page=2&limit=2`);
    expect(ids(body)).toEqual([1]);
    expect(body.meta.total).toBe(3);
  });

  it("leaves out threads by someone the viewer has blocked", async () => {
    const { app } = buildTestApp({
      seed: {
        ...seed(),
        blocks: [
          {
            blocker_id: USER_A,
            blocked_id: USER_B,
            created_at: daysAgo(1),
          },
        ],
      },
    });
    const { body } = await request(app)
      .get(url)
      .set("Authorization", authHeader(USER_A));
    expect(ids(body)).toEqual([1]);
    expect(body.meta.total).toBe(1);
  });

  it("is a 404 for someone who does not exist", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const { status } = await request(app).get(
      "/api/v1/community/replies?username=nobody",
    );
    expect(status).toBe(404);
  });
});

describe("community images", () => {
  it("stores an uploaded picture and returns where it lives", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/images")
      .set("Authorization", authHeader(USER_A))
      .set("Content-Type", "image/webp")
      .send(await webpWithPayload("<html>"));

    expect(response.status).toBe(201);
    const stored = state.communityImages.get(response.body.url)!.bytes;
    expect(isWebp(stored)).toBe(true);
    expect(stored.includes("<html>")).toBe(false);
  });

  it("takes a JPEG from a browser that cannot encode WebP, and stores WebP", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/images")
      .set("Authorization", authHeader(USER_A))
      .set("Content-Type", "image/jpeg")
      .send(await realJpeg());

    expect(response.status).toBe(201);
    expect(isWebp(state.communityImages.get(response.body.url)!.bytes)).toBe(
      true,
    );
  });

  it("refuses bytes that are not a picture", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/images")
      .set("Authorization", authHeader(USER_A))
      .set("Content-Type", "image/webp")
      .send(Buffer.from("not an image at all"));

    expect(response.status).toBe(400);
  });

  it("accepts a message showing a picture its author uploaded", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_A))
      .send({
        body: {
          type: "doc",
          content: [{ type: "image", attrs: { src: IMAGE_URL } }],
        },
      });

    expect(response.status).toBe(201);
  });

  it("refuses a message showing someone else's upload", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({
        body: {
          type: "doc",
          content: [{ type: "image", attrs: { src: IMAGE_URL } }],
        },
      });

    expect(response.status).toBe(422);
  });

  it("refuses a message showing a picture from elsewhere", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({
        body: {
          type: "doc",
          content: [
            { type: "image", attrs: { src: "https://evil.example/pixel.png" } },
          ],
        },
      });

    expect(response.status).toBe(422);
  });

  it("refuses a picture from elsewhere tucked inside a list", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({
        body: {
          type: "doc",
          content: [
            {
              type: "bulletList",
              content: [
                {
                  type: "listItem",
                  content: [
                    {
                      type: "image",
                      attrs: { src: "https://evil.example/pixel.png" },
                    },
                  ],
                },
              ],
            },
          ],
        },
      });

    expect(response.status).toBe(422);
  });

  it("refuses a bucket URL that climbs out of the folder", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });
    const climbing = IMAGE_URL.replace(
      `${USER_A}/1.webp`,
      `${USER_A}/%2e%2e/%2e%2e/avatars/x.webp`,
    );

    const response = await request(app)
      .post("/api/v1/community/threads/1/messages")
      .set("Authorization", authHeader(USER_B))
      .send({
        body: {
          type: "doc",
          content: [{ type: "image", attrs: { src: climbing } }],
        },
      });

    expect(response.status).toBe(422);
  });
});

describe("structured patch notes", () => {
  const note = {
    title: "v1.1.2",
    intro: "A big one.",
    items: [
      { kind: "fix", text: "Fixed the thing.", link: null },
      {
        kind: "feature",
        text: "Import from Steam.",
        link: "/settings?section=content",
      },
    ],
    outro: null,
  };
  const post = (as: string, body: object = note) =>
    request(buildTestApp({ seed: communitySeed() }).app)
      .post("/api/v1/community/patch-notes")
      .set("Authorization", authHeader(as))
      .send(body);

  it("posts a release, with the body written from it", async () => {
    const { app, state } = buildTestApp({ seed: communitySeed() });
    const response = await request(app)
      .post("/api/v1/community/patch-notes")
      .set("Authorization", authHeader(ADMIN))
      .send(note);

    expect(response.status).toBe(201);
    expect(response.body.patchNote).toEqual(note);
    const saved = state.communityMessages.at(-1)!;
    expect(saved.thread_id).toBe(2);
    // The body lists features before fixes, whatever order they came in.
    expect(JSON.stringify(saved.body)).toMatch(
      /v1\.1\.2.*A big one.*New: .*Import from Steam.*Fix: .*Fixed the thing/,
    );

    const summary = await request(app).get("/api/v1/community/patch-notes");
    expect(summary.body.latest.title).toBe("v1.1.2");
  });

  it("is for admins only", async () => {
    expect((await post(USER_A)).status).toBe(403);
  });

  it("refuses a link that isn't a page here or https", async () => {
    const response = await post(ADMIN, {
      ...note,
      items: [{ kind: "feature", text: "Click", link: "javascript:alert(1)" }],
    });
    expect(response.status).toBe(422);
  });

  it("refuses a release with nothing in it", async () => {
    const response = await post(ADMIN, {
      title: "Empty",
      intro: null,
      items: [],
      outro: null,
    });
    expect(response.status).toBe(422);
  });

  it("edits a release, keeping its date", async () => {
    const { app, state } = buildTestApp({ seed: communitySeed() });
    const response = await request(app)
      .put("/api/v1/community/patch-notes/2")
      .set("Authorization", authHeader(ADMIN))
      .send({ ...note, title: "v1.0 Launch" });

    expect(response.status).toBe(200);
    const entry = state.communityMessages.find((m) => m.id === 2)!;
    expect(entry.patch_note).toMatchObject({ title: "v1.0 Launch" });
    expect(entry.created_at).toBe(response.body.createdAt);
  });

  it("only edits patch notes entries", async () => {
    const { app } = buildTestApp({ seed: communitySeed() });
    const response = await request(app)
      .put("/api/v1/community/patch-notes/1")
      .set("Authorization", authHeader(ADMIN))
      .send(note);
    expect(response.status).toBe(404);
  });
});
