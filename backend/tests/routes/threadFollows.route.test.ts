import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { createInMemoryRepos } from "../helpers/inMemoryRepos.js";
import {
  baseSeed,
  buildMessage,
  buildProfile,
  buildThread,
  doc,
} from "../helpers/fixtures.js";

const USER_C = "33333333-3333-3333-3333-333333333333";
const USER_D = "44444444-4444-4444-4444-444444444444";

/** A's thread, where B and C have each posted at the top level. */
const seed = () => ({
  ...baseSeed(),
  profiles: [
    ...baseSeed().profiles,
    buildProfile({ id: USER_C, username: "thirduser" }),
    buildProfile({ id: USER_D, username: "fourthuser" }),
  ],
  communityThreads: [buildThread({ id: 1, author_id: USER_A })],
  communityMessages: [
    buildMessage({ id: 1, thread_id: 1, author_id: USER_A, is_opening: true }),
    buildMessage({ id: 2, thread_id: 1, author_id: USER_B }),
    buildMessage({ id: 3, thread_id: 1, author_id: USER_C }),
  ],
  threadFollows: [
    { user_id: USER_A, thread_id: 1, following: true },
    { user_id: USER_B, thread_id: 1, following: true },
    { user_id: USER_C, thread_id: 1, following: true },
  ],
});

const post = (app: Express, as: string, parentId?: number) =>
  request(app)
    .post("/api/v1/community/threads/1/messages")
    .set("Authorization", authHeader(as))
    .send({ body: doc("Hello"), ...(parentId ? { parentId } : {}) });

const followRow = (
  state: {
    notifications: {
      user_id: string;
      dedupe_key: string | null;
      data: Record<string, unknown>;
      read_at: string | null;
    }[];
  },
  user: string,
) =>
  state.notifications.find(
    (n) => n.user_id === user && n.dedupe_key === "thread_follow:1",
  );

describe("following a thread", () => {
  it("tells everyone following it, counted into one row each until they look", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    await post(app, USER_D);
    await post(app, USER_D);
    await post(app, USER_D);

    expect(followRow(state, USER_B)?.data).toMatchObject({
      count: 3,
      following: true,
      threadTitle: "Best side quest?",
    });
    expect(followRow(state, USER_C)?.data.count).toBe(3);
    // The author hears as the author, not as a follower.
    expect(followRow(state, USER_A)).toBeUndefined();
  });

  it("starts the count again once they've opened the thread", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    await post(app, USER_D);
    await post(app, USER_D);
    await request(app)
      .get("/api/v1/community/threads/1")
      .set("Authorization", authHeader(USER_B));
    expect(followRow(state, USER_B)?.read_at).not.toBeNull();

    await post(app, USER_D);
    expect(followRow(state, USER_B)?.data.count).toBe(1);
  });

  it("emails a follower once per batch, on the replies switch", async () => {
    const { app, email } = buildTestApp({ seed: seed() });
    await post(app, USER_D);
    await post(app, USER_D);
    await email.flush();
    const toB = email.sent.filter((m) => m.subject.includes("replied in Best"));
    expect(toB.map((m) => m.subject)).toContain(
      "fourthuser replied in Best side quest?",
    );
    expect(
      email.sent.filter(
        (m) => m.subject === "fourthuser replied in Best side quest?",
      ),
    ).toHaveLength(2);
  });

  it("follows a thread for whoever posts in it, and says so when they open it", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    await post(app, USER_D);
    expect(state.threadFollows).toContainEqual({
      user_id: USER_D,
      thread_id: 1,
      following: true,
    });
    const thread = await request(app)
      .get("/api/v1/community/threads/1")
      .set("Authorization", authHeader(USER_D));
    expect(thread.body.following).toBe(true);
  });

  it("stays off once turned off, even after posting again", async () => {
    const { app, state } = buildTestApp({ seed: seed() });
    const off = await request(app)
      .put("/api/v1/community/threads/1/follow")
      .set("Authorization", authHeader(USER_B))
      .send({ following: false });
    expect(off.body).toEqual({ following: false });

    await post(app, USER_B);
    await post(app, USER_D);
    expect(followRow(state, USER_B)).toBeUndefined();
  });

  it("posts the reply though telling some people fails, and tells the rest", async () => {
    const { repos, state } = createInMemoryRepos(seed());
    const bump = repos.notifications.bumpFollowedThread;
    repos.notifications.bumpFollowedThread = async (user, ...rest) => {
      if (user === USER_B) throw new Error("database blinked");
      return bump.call(repos.notifications, user, ...rest);
    };
    const raise = repos.notifications.raise;
    repos.notifications.raise = async (draft) => {
      if (draft.userId === USER_A) throw new Error("database blinked");
      return raise.call(repos.notifications, draft);
    };
    const { app, email } = buildTestApp({ repos });

    expect((await post(app, USER_D)).status).toBe(201);
    await email.flush();

    expect(followRow(state, USER_B)).toBeUndefined();
    expect(followRow(state, USER_C)).toBeDefined();
  });

  it("needs a sign-in to follow", async () => {
    const { app } = buildTestApp({ seed: seed() });
    const response = await request(app)
      .put("/api/v1/community/threads/1/follow")
      .send({ following: true });
    expect(response.status).toBe(401);
  });

  it("never reaches a follower who blocked the poster", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...seed(),
        blocks: [
          {
            blocker_id: USER_B,
            blocked_id: USER_D,
            created_at: new Date().toISOString(),
          },
        ],
      },
    });
    await post(app, USER_D);
    expect(followRow(state, USER_B)).toBeUndefined();
    expect(followRow(state, USER_C)?.data.count).toBe(1);
  });

  it("tells a thread's author it was their thread, even inside a conversation", async () => {
    const { app, state } = buildTestApp({
      seed: {
        ...seed(),
        communityMessages: [
          ...seed().communityMessages,
          buildMessage({
            id: 4,
            thread_id: 1,
            author_id: USER_A,
            parent_id: 2,
          }),
        ],
      },
    });
    await post(app, USER_C, 2);
    const toAuthor = state.notifications.find(
      (n) => n.user_id === USER_A && n.kind === "community_reply",
    );
    expect(toAuthor?.data.reason).toBe("thread");
  });
});
