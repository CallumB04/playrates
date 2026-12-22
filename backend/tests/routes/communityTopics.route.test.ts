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
  buildGame,
  buildMessage,
  buildThread,
  doc,
} from "../helpers/fixtures.js";

const as = (user: string) => ({ Authorization: authHeader(user) });

/** A game thread, a retro thread by USER_B and a general thread by USER_A. */
const topicSeed = () => ({
  ...baseSeed(),
  communityThreads: [
    buildThread({ id: 1, title: "Best side quest?" }),
    buildThread({
      id: 2,
      subject_kind: "topic",
      game_id: null,
      topic: "retro",
      title: "Cleaning cartridge contacts",
      author_id: USER_B,
    }),
    buildThread({
      id: 3,
      subject_kind: "topic",
      game_id: null,
      topic: "general",
      title: "Good first games for a seven year old",
    }),
  ],
  communityMessages: [
    buildMessage({ id: 1, thread_id: 1, is_opening: true }),
    buildMessage({ id: 2, thread_id: 2, author_id: USER_B, is_opening: true }),
    buildMessage({ id: 3, thread_id: 3, is_opening: true }),
  ],
});

describe("threads about a topic", () => {
  it("opens one with no game, its starter following it", async () => {
    const { app, state } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set(as(USER_A))
      .send({
        subject: { kind: "topic", topic: "lfg" },
        title: "Ranked duo, EU evenings",
        body: doc("Gold, looking to climb."),
      });

    expect(response.status).toBe(201);
    expect(response.body.thread.subject).toEqual({
      kind: "topic",
      topic: "lfg",
    });
    expect(response.body.following).toBe(true);
    expect(state.communityThreads.at(-1)).toMatchObject({
      subject_kind: "topic",
      topic: "lfg",
      game_id: null,
    });
  });

  it("refuses a topic that isn't on the list", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set(as(USER_A))
      .send({
        subject: { kind: "topic", topic: "politics" },
        title: "Anything goes",
        body: doc("Hello"),
      });

    expect(response.status).toBe(422);
  });

  it("refuses a topic thread that also names a game", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set(as(USER_A))
      .send({
        subject: { kind: "topic", topic: "general", gameId: 1 },
        title: "Both at once",
        body: doc("Hello"),
      });

    expect(response.status).toBe(422);
  });

  it("asks a signed-out visitor to sign in before starting one", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .send({
        subject: { kind: "topic", topic: "general" },
        title: "Hello there",
        body: doc("Hello"),
      });

    expect(response.status).toBe(401);
  });

  it("lists topic threads beside game threads", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get("/api/v1/community/threads");

    expect(response.status).toBe(200);
    expect(response.body.data.map((t: { id: number }) => t.id).sort()).toEqual([
      1, 2, 3,
    ]);
  });

  it("narrows the list to one topic", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get(
      "/api/v1/community/threads?topic=retro",
    );

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: 2,
      subject: { kind: "topic", topic: "retro" },
    });
    expect(response.body.meta.total).toBe(1);
  });

  it("narrows the list to threads about games", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get(
      "/api/v1/community/threads?topic=games",
    );

    expect(response.body.data.map((t: { id: number }) => t.id)).toEqual([1]);
    expect(response.body.meta.total).toBe(1);
  });

  it("takes Parents, a retired topic, as General from a tab still open", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const list = await request(app).get(
      "/api/v1/community/threads?topic=parents",
    );
    expect(list.body.data.map((t: { id: number }) => t.id)).toEqual([3]);

    const created = await request(app)
      .post("/api/v1/community/threads")
      .set(as(USER_A))
      .send({
        subject: { kind: "topic", topic: "parents" },
        title: "Playing together",
        body: doc("Any ideas?"),
      });
    expect(created.status).toBe(201);
    expect(created.body.thread.subject.topic).toBe("general");
  });

  it("refuses to start a thread in Games without a game", async () => {
    const { app } = buildTestApp({ seed: baseSeed() });

    const response = await request(app)
      .post("/api/v1/community/threads")
      .set(as(USER_A))
      .send({
        subject: { kind: "topic", topic: "games" },
        title: "Hello there",
        body: doc("Hello"),
      });

    expect(response.status).toBe(422);
  });

  it("refuses to narrow by a topic that isn't on the list", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get(
      "/api/v1/community/threads?topic=politics",
    );

    expect(response.status).toBe(422);
  });

  it("finds them by search", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get(
      "/api/v1/community/threads?q=cartridge",
    );

    expect(response.body.data.map((t: { id: number }) => t.id)).toEqual([2]);
  });

  it("hides one from someone its author has blocked, and the other way", async () => {
    const seed = {
      ...topicSeed(),
      blocks: [
        {
          blocker_id: USER_A,
          blocked_id: USER_B,
          created_at: new Date().toISOString(),
        },
      ],
    };
    const { app } = buildTestApp({ seed });

    const blocker = await request(app)
      .get("/api/v1/community/threads?topic=retro")
      .set(as(USER_A));
    expect(blocker.body.data).toEqual([]);
    expect(
      (await request(app).get("/api/v1/community/threads/2").set(as(USER_A)))
        .status,
    ).toBe(404);

    // USER_B was blocked, and doesn't see USER_A's general thread either.
    const blocked = await request(app)
      .get("/api/v1/community/threads?topic=general")
      .set(as(USER_B));
    expect(blocked.body.data).toEqual([]);
    expect(
      (await request(app).get("/api/v1/community/threads/3").set(as(USER_B)))
        .status,
    ).toBe(404);
  });

  it("follows one for whoever replies, and tells its followers", async () => {
    const { app, state } = buildTestApp({ seed: topicSeed() });

    await request(app)
      .post("/api/v1/community/threads/2/messages")
      .set(as(USER_A))
      .send({ body: doc("Isopropyl and a cotton bud.") });

    expect(
      state.threadFollows.some(
        (f) => f.user_id === USER_A && f.thread_id === 2 && f.following,
      ),
    ).toBe(true);
    expect(
      state.notifications.some(
        (n) => n.user_id === USER_B && n.kind === "community_reply",
      ),
    ).toBe(true);
  });

  it("puts a topic thread in trending, with no game behind it", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get(
      "/api/v1/community/trending?limit=3",
    );

    const topical = response.body.find((t: { id: number }) => t.id === 2);
    expect(topical.subject).toEqual({ kind: "topic", topic: "retro" });
  });

  it("still keeps an adult game's threads out for someone who hasn't opted in", async () => {
    const seed = topicSeed();
    const { app } = buildTestApp({
      seed: {
        ...seed,
        games: [buildGame({ has_sexual_content: true })],
      },
    });

    const response = await request(app).get("/api/v1/community/threads");

    expect(response.body.data.map((t: { id: number }) => t.id).sort()).toEqual([
      2, 3,
    ]);
  });
});

describe("a topic's page for search engines", () => {
  it("has its own head, its threads and its trail", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get("/community/topic/retro");

    expect(response.status).toBe(200);
    expect(response.text).toContain(
      "<title>Retro and collecting / PlayRates</title>",
    );
    expect(response.text).toContain("Cleaning cartridge contacts");
    expect(response.text).not.toContain("Good first games");
    expect(response.text).toContain('"CollectionPage"');
    expect(response.text).not.toContain("noindex");
  });

  it("has one for the threads about games", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get("/community/topic/games");

    expect(response.text).toContain("<title>Games / PlayRates</title>");
    expect(response.text).toContain("Best side quest?");
    expect(response.text).not.toContain("Cleaning cartridge contacts");
  });

  it("sends the retired Parents page to the community", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get("/community/topic/parents");

    expect(response.status).toBe(301);
    expect(response.headers.location).toBe("/community");
  });

  it("is a 404 for a topic that isn't on the list", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    expect((await request(app).get("/community/topic/politics")).status).toBe(
      404,
    );
  });

  it("names a thread's topic, and leads back to it", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get("/community/thread/2");

    expect(response.text).toContain("A thread in Retro and collecting");
    expect(response.text).toContain('href="/community/topic/retro"');
  });

  it("puts every topic in the sitemap", async () => {
    const { app } = buildTestApp({ seed: topicSeed() });

    const response = await request(app).get("/sitemaps/pages.xml");

    for (const topic of ["games", "general", "retro", "lfg"]) {
      expect(response.text).toContain(
        `https://playrates.app/community/topic/${topic}`,
      );
    }
  });
});
