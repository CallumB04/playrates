import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type { Express } from "express";
import {
  playerCardVersion,
  OLD_QUESTS,
  questDef,
  REFERRAL,
  xpForLevel,
  levelTokens,
} from "@playrates/shared";
import type { PushSender } from "../../src/config/push.js";
import {
  authHeader,
  buildTestApp,
  createPushRecorder,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import {
  baseSeed,
  buildFriendship,
  buildGame,
  buildGameLog,
  buildProfile,
  buildReview,
} from "../helpers/fixtures.js";

const STRANGER = "33333333-3333-3333-3333-333333333333";
const NEWBIE = "44444444-4444-4444-4444-444444444444";

const as = (user: string) => ({ Authorization: authHeader(user) });

const setup = (overrides: object = {}, push?: PushSender) => {
  const built = buildTestApp({
    push,
    seed: {
      ...baseSeed(),
      profiles: [
        buildProfile(),
        buildProfile({ id: USER_B, username: "frienduser" }),
        buildProfile({ id: STRANGER, username: "stranger" }),
        buildProfile({
          id: NEWBIE,
          username: "newbie",
          created_at: new Date().toISOString(),
        }),
      ],
      friendships: [buildFriendship({ status: "accepted" })],
      ...overrides,
    },
  });
  const app: Express = built.app;
  const progress = async (user = USER_A) =>
    (await request(app).post("/api/v1/me/progress").set(as(user))).body;
  const xp = (user: string, source: string, key: string, amount?: number) =>
    built.repos.progress.awardXp(user, source, key, amount);
  const tokens = (user: string, amount: number) =>
    built.repos.progress.awardTokens(
      user,
      "test",
      `test:${Math.random()}`,
      amount,
    );
  return { ...built, app, progress, xp, tokens };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("progress", () => {
  it("starts at level 1 and climbs with the ledger", async () => {
    const { progress, xp } = setup();
    expect((await progress()).level).toMatchObject({ level: 1, xp: 0 });

    await xp(USER_A, "quest", "q1", xpForLevel(3));
    const now = await progress();
    expect(now.level.level).toBe(3);
    // Levels 2 and 3 are worth 5 tokens each.
    expect(now.tokens).toBe(10);
    expect(now.unseen.tokens).toBe(10);
  });

  it("unlocks badges from the counts, once, with their XP and tokens", async () => {
    const { progress, state } = setup();
    state.progressMetrics.set(USER_A, { logged: 55 });

    const first = await progress();
    expect(first.unseen.badges.map((b: { metal: number }) => b.metal)).toEqual([
      1, 2,
    ]);
    // Bronze 25 and silver 50.
    expect(first.xp).toBe(75);

    const second = await progress();
    expect(second.xp).toBe(75);
    expect(state.userBadges.filter((b) => b.user_id === USER_A)).toHaveLength(
      2,
    );
  });

  it("pays a member from before progress one capped sum, once", async () => {
    const { progress, state, app } = setup();
    state.profiles.find((p) => p.id === USER_A)!.revealed_at = null;
    state.progressMetrics.set(USER_A, {
      logged: 600,
      finished: 250,
      mastered: 120,
      rated: 600,
      hours: 6000,
      reviews: 200,
      reviewUpvotes: 2000,
    });

    const first = await progress();
    expect(first.reveal).toBe(true);
    expect(first.tokens).toBe(300);
    expect(first.unseen.xp).toEqual([]);
    const again = await progress();
    expect(again.tokens).toBe(300);

    await request(app).post("/api/v1/me/progress/revealed").set(as(USER_A));
    const after = await progress();
    expect(after.reveal).toBe(false);
    // Nothing from the launch comes back as a toast or a second payment.
    expect(after.tokens).toBe(300);
    expect(after.unseen.xp).toEqual([]);
  });

  it("spends one shield on a missed week when two requests land together", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // Tuesday 27 October. The weeks of the 19th and the 5th were missed, and
    // October has one free shield.
    vi.setSystemTime(new Date("2026-10-27T12:00:00Z"));
    const { state, repos, progress, xp } = setup();
    for (const [key, at] of [
      ["game:1", "2026-10-13T12:00:00.000Z"],
      ["game:2", "2026-09-29T12:00:00.000Z"],
    ] as const) {
      await xp(USER_A, "play", key, 5);
      state.xpEvents.find((e) => e.key === key)!.created_at = at;
    }
    state.userItems.push({
      user_id: USER_A,
      item: "streak_shield",
      quantity: 2,
    });

    // Both read the shields before either spends one.
    const spend = repos.progress.spendShield;
    let waiting = 0;
    let go = () => {};
    const both = new Promise<void>((resolve) => (go = resolve));
    repos.progress.spendShield = async (...args) => {
      if (++waiting === 2) go();
      await both;
      return spend(...args);
    };
    const [one, two] = await Promise.all([progress(), progress()]);

    expect(waiting).toBe(2);
    expect(state.shieldsUsed).toEqual([
      { user_id: USER_A, week: "2026-10-19" },
    ]);
    for (const result of [one, two]) {
      expect(result.streak).toMatchObject({ weeks: 2, spareShields: 1 });
    }
  });

  it("keeps a weekly streak and pays it once a week", async () => {
    const { progress, xp } = setup();
    await xp(USER_A, "rate", "rate:1");
    const result = await progress();
    expect(result.streak).toMatchObject({ weeks: 1, thisWeek: true });
    const streakXp = result.xp - 5;
    expect(streakXp).toBe(22);
    expect((await progress()).xp - 5).toBe(22);
  });

  it("completes a quest once its count is reached, and pays it once", async () => {
    const { progress, xp } = setup();
    const quest = (await progress()).quests.week[0] as {
      key: string;
      target: number;
    };
    const def = questDef(quest.key)!;
    for (let i = 0; i < quest.target; i++)
      await xp(USER_A, def.sources[0]!, `step:${i}`);

    const after = await progress();
    expect(after.quests.week[0]).toMatchObject({
      done: true,
      count: quest.target,
    });
    const paid = after.xp;
    expect((await progress()).xp).toBe(paid);
  });

  // Every page asks for progress, and each award call is a round trip:
  // one made on an earlier visit isn't made again.
  it("makes no award calls on a visit with nothing new", async () => {
    const { progress, xp, repos } = setup();
    await xp(USER_A, "rate", "rate:1");
    const quest = (await progress()).quests.week[0] as { key: string };
    const def = questDef(quest.key)!;
    for (let i = 0; i < def.target; i++)
      await xp(USER_A, def.sources[0]!, `again:${i}`);
    const first = await progress();
    expect(first.quests.week[0]).toMatchObject({ done: true });

    const award = vi.spyOn(repos.progress, "awardXp");
    const tokens = vi.spyOn(repos.progress, "awardTokens");
    const again = await progress();

    expect(award).not.toHaveBeenCalled();
    expect(tokens).not.toHaveBeenCalled();
    expect(again.xp).toBe(first.xp);
    expect(again.quests.week[0]).toMatchObject({ done: true });
  });

  it("clears what it has shown", async () => {
    const { app, progress, xp } = setup();
    await xp(USER_A, "rate", "rate:1");
    const seen = await progress();
    const last = seen.unseen.xp.at(-1).id;
    await request(app)
      .post("/api/v1/me/progress/seen")
      .set(as(USER_A))
      .send({ xpEventId: last });
    expect((await progress()).unseen.xp).toEqual([]);
  });
});

describe("the shop", () => {
  it("sells what you can afford and refuses the rest", async () => {
    const { app, tokens } = setup();
    await tokens(USER_A, 150);
    const buy = (item: string) =>
      request(app).post(`/api/v1/shop/${item}/buy`).set(as(USER_A));

    expect((await buy("font_pixel")).status).toBe(402);
    expect((await buy("frame_neon")).body).toEqual({ tokens: 30, owned: 1 });
    expect((await buy("frame_neon")).status).toBe(409);
    expect((await buy("not_a_thing")).status).toBe(422);

    const shop = (await request(app).get("/api/v1/shop").set(as(USER_A))).body;
    expect(shop.tokens).toBe(30);
    expect(
      shop.items.find((i: { item: string }) => i.item === "frame_neon"),
    ).toMatchObject({
      owned: 1,
      affordable: false,
    });
  });

  it("prices each slot higher than the last", async () => {
    const { app, tokens } = setup();
    await tokens(USER_A, 1000);
    const price = async () =>
      (await request(app).get("/api/v1/shop").set(as(USER_A))).body.items.find(
        (i: { item: string }) => i.item === "slot_showcase",
      ).price;
    expect(await price()).toBe(150);
    await request(app).post("/api/v1/shop/slot_showcase/buy").set(as(USER_A));
    expect(await price()).toBe(225);
  });
});

describe("style", () => {
  it("wears what's unlocked and refuses what isn't", async () => {
    const { app, xp, tokens } = setup();
    const style = (body: object) =>
      request(app)
        .patch("/api/v1/me/progress/style")
        .set(as(USER_A))
        .send(body);

    expect((await style({ frame: "gold" })).status).toBe(403);
    await xp(USER_A, "quest", "q", xpForLevel(20));
    expect((await style({ frame: "gold" })).status).toBe(204);

    expect((await style({ frame: "neon" })).status).toBe(403);
    await tokens(USER_A, 120);
    await request(app).post("/api/v1/shop/frame_neon/buy").set(as(USER_A));
    expect((await style({ frame: "neon" })).status).toBe(204);

    const me = await request(app).get("/api/v1/profiles/me").set(as(USER_A));
    expect(me.body).toMatchObject({ level: 20, frame: "neon" });

    expect((await style({ frame: "none" })).status).toBe(204);
    const bare = await request(app).get("/api/v1/profiles/me").set(as(USER_A));
    expect(bare.body.frame).toBeNull();
  });

  it("sets a name's font and colour by level or purchase", async () => {
    const { app, xp, tokens } = setup();
    const style = (body: object) =>
      request(app)
        .patch("/api/v1/me/progress/style")
        .set(as(USER_A))
        .send(body);

    expect((await style({ nameFont: "orbitron" })).status).toBe(403);
    await xp(USER_A, "quest", "q", xpForLevel(15));
    expect((await style({ nameFont: "orbitron" })).status).toBe(204);

    expect((await style({ nameColour: "ember" })).status).toBe(403);
    await tokens(USER_A, 75);
    await request(app).post("/api/v1/shop/colour_ember/buy").set(as(USER_A));
    expect((await style({ nameColour: "ember" })).status).toBe(204);

    const me = await request(app).get("/api/v1/profiles/devuser");
    expect(me.body).toMatchObject({
      nameFont: "orbitron",
      nameColour: "ember",
    });
  });

  it("shows only badges you hold, as many as you have slots for", async () => {
    const { app, progress, state } = setup();
    state.progressMetrics.set(USER_A, {
      logged: 10,
      rated: 10,
      reviews: 1,
      friends: 1,
      posts: 1,
      mastered: 1,
    });
    await progress();
    const style = (showcase: string[]) =>
      request(app)
        .patch("/api/v1/me/progress/style")
        .set(as(USER_A))
        .send({ showcase });

    expect((await style(["collector", "rater"])).status).toBe(204);
    expect((await style(["finisher"])).status).toBe(403);
    expect(
      (
        await style([
          "collector",
          "rater",
          "critic",
          "social_butterfly",
          "voice",
          "completionist",
        ])
      ).status,
    ).toBe(422);
  });

  it("leaves out a pinned badge that isn't held, such as a retired one", async () => {
    const { app, progress, state } = setup();
    state.progressMetrics.set(USER_A, { logged: 10 });
    await progress();
    state.profiles.find((p) => p.id === USER_A)!.showcase_badges = [
      "early_adopter",
      "collector",
    ];
    const res = await request(app).get("/api/v1/progress/devuser/badges");
    expect(res.body.showcase).toEqual(["collector"]);
  });
});

type Task = { done: boolean; tokens: number };
/** What the tasks done so far and the levels reached have paid: which task
 *  the week deals first decides how much XP the steps bring, and the XP
 *  can reach a level with tokens of its own ("Finish a game" does). */
const paidFor = (p: {
  quests: { week: Task[]; month: Task[] };
  level: { level: number };
}) =>
  [...p.quests.week, ...p.quests.month]
    .filter((q) => q.done)
    .reduce((n, q) => n + q.tokens, 0) +
  Array.from({ length: p.level.level - 1 }, (_, i) =>
    levelTokens(i + 2),
  ).reduce((n, t) => n + t, 0);

describe("tasks", () => {
  it("pays each task's tokens once, with its XP", async () => {
    const { progress, xp } = setup();
    const before = await progress();
    const task = before.quests.week[0] as { key: string; target: number };
    const def = questDef(task.key)!;
    for (let i = 0; i < task.target; i++)
      await xp(USER_A, def.sources[0]!, `step:${i}`);

    const after = await progress();
    expect(after.quests.week[0]).toMatchObject({ done: true, tokens: 5 });
    expect(after.tokens - before.tokens).toBe(paidFor(after) - paidFor(before));
    expect((await progress()).tokens).toBe(after.tokens);
  });
});

describe("tokens said once", () => {
  it("says a task's tokens on the visit that pays them, not every one after", async () => {
    const { progress, xp } = setup();
    const before = await progress();
    const task = before.quests.week[0] as { key: string };
    const def = questDef(task.key)!;
    for (let i = 0; i < def.target; i++)
      await xp(USER_A, def.sources[0]!, `step:${i}`);

    const paid = await progress();
    expect(paid.unseen.tokens).toBeGreaterThanOrEqual(5);
    expect(paid.unseen.tokens).toBe(paidFor(paid) - paidFor(before));
    expect((await progress()).unseen.tokens).toBe(0);
  });

  it("pays a member from before for what comes after their launch sum", async () => {
    const { progress, state, xp } = setup();
    state.profiles.find((p) => p.id === USER_A)!.revealed_at = null;
    state.progressMetrics.set(USER_A, { logged: 10 });
    const first = await progress();
    expect(first.reveal).toBe(true);

    // Still to see the reveal, they reach level 5 and its 15 tokens.
    await xp(USER_A, "quest", "q", xpForLevel(5));
    const later = await progress();
    expect(later.reveal).toBe(true);
    expect(later.tokens - first.tokens).toBeGreaterThanOrEqual(15);
  });
});

describe("the Get started list, now gone", () => {
  it("tells an old tab it’s all done, and pays nobody for it", async () => {
    const { progress, state } = setup();
    state.progressMetrics.set(USER_A, { shelved: 1, rated: 1 });
    const mine = await progress();
    expect(Object.values(mine.setup.steps)).toEqual(Array(8).fill(true));
    expect(state.xpEvents.some((e) => e.key === "setup")).toBe(false);
    expect(state.tokenEvents.some((e) => e.key === "setup")).toBe(false);
  });

  it("leaves what was paid before", async () => {
    const { progress, state } = setup();
    const before = (await progress()).xp;
    state.xpEvents.push({
      id: 9001,
      user_id: USER_A,
      source: "setup",
      key: "setup",
      xp: 150,
      created_at: "2026-11-01T09:00:00.000Z",
    } as (typeof state.xpEvents)[number]);
    state.profiles.find((p) => p.id === USER_A)!.xp += 150;
    expect((await progress()).xp).toBe(before + 150);
  });
});

describe("gifts", () => {
  it("buys an item for a friend, and tells them", async () => {
    const { app, tokens, state } = setup();
    await tokens(USER_A, 150);
    const gift = (item: string, username: string) =>
      request(app)
        .post(`/api/v1/shop/${item}/gift`)
        .set(as(USER_A))
        .send({ username });

    expect((await gift("frame_neon", "stranger")).status).toBe(403);
    expect((await gift("frame_neon", "frienduser")).body).toEqual({
      tokens: 30,
      cost: 120,
    });
    expect((await gift("frame_neon", "frienduser")).status).toBe(409);
    expect(
      state.userItems.find(
        (i) => i.user_id === USER_B && i.item === "frame_neon",
      ),
    ).toMatchObject({ quantity: 1 });
    expect(
      state.notifications.find((n) => n.kind === "gift_received"),
    ).toMatchObject({
      user_id: USER_B,
      data: { username: "devuser", item: "frame_neon" },
    });

    const friends = await request(app)
      .get("/api/v1/shop/frame_neon/friends")
      .set(as(USER_A));
    expect(friends.body).toEqual([
      expect.objectContaining({
        username: "frienduser",
        full: true,
        price: 120,
      }),
    ]);
  });
});

describe("pinned reviews", () => {
  it("pins your own reviews, as many as you've bought room for", async () => {
    const { app, tokens } = setup({
      reviews: [buildReview(), buildReview({ id: 2, user_id: USER_B })],
    });
    const pin = (ids: number[]) =>
      request(app)
        .patch("/api/v1/me/progress/style")
        .set(as(USER_A))
        .send({ pinnedReviews: ids });

    expect((await pin([1])).status).toBe(422);
    await tokens(USER_A, 100);
    await request(app)
      .post("/api/v1/shop/slot_pinned_review/buy")
      .set(as(USER_A));
    expect((await pin([2])).status).toBe(404);
    expect((await pin([1])).status).toBe(204);

    const me = await request(app).get("/api/v1/profiles/devuser");
    expect(me.body.pinnedReviews).toEqual([1]);

    const shown = await request(app).get(
      "/api/v1/users/devuser/reviews/pinned",
    );
    expect(shown.body.map((r: { id: number }) => r.id)).toEqual([1]);
  });
});

describe("badges in the bell", () => {
  const told = (state: { notifications: { kind: string; data: unknown }[] }) =>
    state.notifications
      .filter((n) => n.kind === "badge_earned")
      .map((n) => n.data);

  it("says a badge once, by the best metal reached", async () => {
    const { progress, state } = setup();
    state.progressMetrics.set(USER_A, { finished: 30 });
    await progress();
    expect(told(state)).toContainEqual({ badge: "finisher", metal: 2 });
    expect(told(state)).not.toContainEqual({ badge: "finisher", metal: 1 });
    const before = told(state);
    await progress();
    expect(told(state)).toEqual(before);
  });

  it("leaves a first run's badges to the reveal", async () => {
    const { progress, state } = setup();
    state.progressMetrics.set(USER_A, { finished: 30 });
    state.profiles.find((p) => p.id === USER_A)!.revealed_at = null;
    await progress();
    expect(told(state)).toEqual([]);
  });
});

describe("referrals", () => {
  it("is said once, in the first week, never by yourself", async () => {
    const { app, state } = setup();
    const refer = (user: string, username: string) =>
      request(app).post("/api/v1/me/referral").set(as(user)).send({ username });

    expect((await refer(NEWBIE, "newbie")).status).toBe(404);
    expect((await refer(USER_B, "devuser")).status).toBe(409);
    expect((await refer(NEWBIE, "devuser")).status).toBe(204);
    expect((await refer(NEWBIE, "frienduser")).status).toBe(409);

    expect(state.notifications.find((n) => n.user_id === USER_A)).toMatchObject(
      {
        kind: "referral_joined",
      },
    );
  });

  it("pays both in full as the friend signs up", async () => {
    const { app, state } = setup();
    await request(app)
      .post("/api/v1/me/referral")
      .set(as(NEWBIE))
      .send({ username: "devuser" });

    expect(
      state.xpEvents.find((e) => e.key === `ref:${NEWBIE}:joined`),
    ).toMatchObject({ user_id: USER_A, xp: REFERRAL.inviterXp });
    expect(
      state.tokenEvents.find((e) => e.key === `ref:${NEWBIE}`),
    ).toMatchObject({ user_id: USER_A, amount: REFERRAL.inviterTokens });
    expect(
      state.xpEvents.find(
        (e) => e.user_id === NEWBIE && e.key === "ref:welcome",
      ),
    ).toMatchObject({ xp: REFERRAL.welcomeXp });
    expect(
      state.tokenEvents.find(
        (e) => e.user_id === NEWBIE && e.key === "ref:welcome",
      ),
    ).toMatchObject({ amount: REFERRAL.welcomeTokens });
  });

  // Before invites paid at signup, joining paid 50 XP and the rest waited
  // on the friend's first games.
  it("pays one from before in full on the friend's next visit, once", async () => {
    const { progress, state, xp } = setup({
      profiles: [
        buildProfile(),
        buildProfile({
          id: NEWBIE,
          username: "newbie",
          created_at: new Date().toISOString(),
          referred_by: USER_A,
        }),
      ],
    });
    await xp(USER_A, "referral_joined", `ref:${NEWBIE}:joined`, 50);

    const newbie = await progress(NEWBIE);
    await progress(NEWBIE);

    expect(
      state.xpEvents.filter((e) => e.key === `ref:${NEWBIE}:joined`),
    ).toEqual([expect.objectContaining({ xp: REFERRAL.inviterXp })]);
    expect(
      state.tokenEvents.filter((e) => e.key === `ref:${NEWBIE}`),
    ).toHaveLength(1);
    expect(newbie.tokens).toBeGreaterThanOrEqual(REFERRAL.welcomeTokens);
  });
});

describe("the leaderboard", () => {
  it("ranks you among your friends only", async () => {
    const { app, xp } = setup();
    await xp(USER_B, "rate", "r1", 50);
    await xp(USER_A, "rate", "r2", 30);
    await xp(STRANGER, "rate", "r3", 500);

    const rows = (
      await request(app).get("/api/v1/me/leaderboard").set(as(USER_A))
    ).body;
    expect(
      rows.map((r: { username: string; rank: number }) => [r.username, r.rank]),
    ).toEqual([
      ["frienduser", 1],
      ["devuser", 2],
    ]);
    expect(rows[1].isYou).toBe(true);
  });
});

describe("the all-time board", () => {
  it("ranks by everything ever earned", async () => {
    const { app, xp, state } = setup();
    await xp(USER_A, "rate", "r1", 30);
    // Earned long ago: off this week's board, on the all-time one.
    state.xpEvents.push({
      id: 999,
      user_id: USER_B,
      source: "rate",
      key: "old",
      xp: 500,
      created_at: "2020-01-01T00:00:00.000Z",
    });
    state.profiles.find((p) => p.id === USER_B)!.xp = 500;

    const board = async (period: string) =>
      (
        await request(app)
          .get(`/api/v1/me/leaderboard?period=${period}`)
          .set(as(USER_A))
      ).body.map((r: { username: string }) => r.username);
    expect(await board("week")).toEqual(["devuser", "frienduser"]);
    expect(await board("all")).toEqual(["frienduser", "devuser"]);
  });
});

describe("the launch and the leaderboard", () => {
  it("leaves the badges a reveal hands out off this week's board", async () => {
    const { app, progress, state } = setup();
    state.profiles.find((p) => p.id === USER_A)!.revealed_at = null;
    state.progressMetrics.set(USER_A, { logged: 600 });
    await progress();

    const rows = (
      await request(app).get("/api/v1/me/leaderboard").set(as(USER_A))
    ).body;
    expect(rows.find((r: { isYou: boolean }) => r.isYou).xp).toBe(0);
  });
});

describe("badges in public", () => {
  it("shows a public profile's badges, and its progress only to its owner", async () => {
    const { app, progress, state } = setup({
      profiles: [buildProfile({ profile_visibility: "everyone" })],
    });
    state.progressMetrics.set(USER_A, { logged: 10 });
    await progress();

    const theirs = (await request(app).get("/api/v1/progress/devuser/badges"))
      .body;
    expect(theirs.held).toEqual([
      expect.objectContaining({ badge: "collector", metal: 1, rarity: 1 }),
    ]);
    expect(theirs.progress).toBeUndefined();
    const mine = (
      await request(app).get("/api/v1/progress/devuser/badges").set(as(USER_A))
    ).body;
    expect(mine.progress.length).toBeGreaterThan(10);
  });

  it("keeps a private profile's badges to its owner", async () => {
    const { app, progress } = setup({
      profiles: [buildProfile({ profile_visibility: "private" })],
    });
    await progress();

    const theirs = await request(app).get("/api/v1/progress/devuser/badges");
    expect(theirs.status).toBe(403);
    const mine = await request(app)
      .get("/api/v1/progress/devuser/badges")
      .set(as(USER_A));
    expect(mine.status).toBe(200);
  });

  it("sends a made-up card version on to the real one", async () => {
    const { app } = setup({
      profiles: [buildProfile({ profile_visibility: "everyone" })],
    });
    const res = await request(app).get(
      "/api/v1/progress/devuser/card.png?v=999999&theme=holo",
    );
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(
      `/api/v1/progress/devuser/card.png?v=${playerCardVersion(0)}&theme=holo`,
    );
  });

  it("draws no player card for a profile that isn't public", async () => {
    const { app } = setup({
      profiles: [buildProfile({ profile_visibility: "friends" })],
    });
    const res = await request(app).get("/api/v1/progress/devuser/card.png");
    expect(res.status).toBe(404);
  });

  it("draws the player card", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    const { app } = setup();
    const res = await request(app)
      .get("/api/v1/progress/devuser/card.png?theme=holo")
      .buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/png");
  }, 20_000);
});

describe("a moment's share picture", () => {
  const picture = (app: Express, query: string, user = "devuser") =>
    request(app)
      .get(`/api/v1/progress/${user}/moment.png?${query}`)
      .buffer(true);

  const withPlays = (overrides: object = {}) =>
    setup({
      games: [
        buildGame(),
        buildGame({ id: 2, slug: "adult", has_sexual_content: true }),
      ],
      gameLogs: [buildGameLog(), buildGameLog({ id: 2, game_id: 2 })],
      ...overrides,
    });

  it("draws a badge, a level, a finished game and a shelf", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    const { app, repos, state } = withPlays();
    await repos.progress.unlockBadge(USER_A, "collector", 2);
    state.progressMetrics.set(USER_A, { logged: 10 });

    for (const query of [
      "kind=badge&badge=collector&metal=2",
      "kind=level&level=1",
      "kind=finished&game=1",
      "kind=shelf&count=10",
    ]) {
      const res = await picture(app, query);
      expect(res.status, query).toBe(200);
      expect(res.headers["content-type"]).toBe("image/png");
    }
  }, 60_000);

  it("draws none for a profile that isn't public", async () => {
    const { app } = withPlays({
      profiles: [buildProfile({ profile_visibility: "friends" })],
    });
    expect((await picture(app, "kind=level&level=1")).status).toBe(404);
  });

  it("refuses what isn't theirs: a badge, a level, a count", async () => {
    const { app, repos, state } = withPlays();
    await repos.progress.unlockBadge(USER_A, "collector", 1);
    state.progressMetrics.set(USER_A, { logged: 9 });

    expect(
      (await picture(app, "kind=badge&badge=collector&metal=2")).status,
    ).toBe(404);
    expect((await picture(app, "kind=badge&badge=rater&metal=1")).status).toBe(
      404,
    );
    expect((await picture(app, "kind=level&level=2")).status).toBe(404);
    expect((await picture(app, "kind=shelf&count=10")).status).toBe(404);
  });

  it("refuses a game they haven't played, and any adult game", async () => {
    const { app } = withPlays();
    expect((await picture(app, "kind=finished&game=3")).status).toBe(404);
    expect((await picture(app, "kind=finished&game=2")).status).toBe(404);
  });

  it("asks for a kind it knows", async () => {
    const { app } = withPlays();
    expect((await picture(app, "kind=review&id=1")).status).toBe(422);
  });
});

describe("account data", () => {
  it("goes in the export, and goes with the account", async () => {
    const { app, xp, tokens, state } = setup();
    await xp(USER_A, "rate", "rate:1");
    await tokens(USER_A, 10);

    const exported = await request(app)
      .get("/api/v1/profiles/me/export")
      .set(as(USER_A));
    expect(exported.body.xpEvents).toHaveLength(1);
    expect(exported.body.tokenEvents).toHaveLength(1);

    await request(app).delete("/api/v1/profiles/me").set(as(USER_A));
    expect(state.xpEvents).toEqual([]);
    expect(state.tokenEvents).toEqual([]);
  });
});

describe("dealing tasks", () => {
  afterEach(() => vi.useRealTimers());

  it("keeps the set it dealt as what suits a member changes", async () => {
    const { progress, state } = setup();
    state.taskFacts.set(USER_A, { unrated: 1 });
    const before = (await progress()).quests.week.map(
      (q: { key: string }) => q.key,
    );
    expect(before[0]).toBe("w_rate1");
    state.taskFacts.set(USER_A, { unrated: 0, rated: 1 });
    expect(
      (await progress()).quests.week.map((q: { key: string }) => q.key),
    ).toEqual(before);
  });

  it("starts the new tasks with a new week, not halfway through one", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-28T12:00:00Z"));
    const { app, progress, state } = setup();
    state.taskFacts.set(USER_A, { newFrom: "2026-10-27T09:00:00Z" });
    const old = OLD_QUESTS.map((q) => q.key);
    const isOld = (q: { key: string }) => old.includes(q.key);

    expect((await progress()).quests.week.every(isOld)).toBe(true);
    // A swap that week is for another of the same.
    const swapped = await request(app)
      .post("/api/v1/me/progress/quests/swap")
      .set(as(USER_A))
      .send({ slot: 0 });
    expect(swapped.body.week.every(isOld)).toBe(true);

    vi.setSystemTime(new Date("2026-11-03T12:00:00Z"));
    const next = await progress();
    expect(next.quests.week.some(isOld)).toBe(false);
  });

  it("asks someone who has just joined for more of their games", async () => {
    const { progress, state } = setup();
    state.taskFacts.set(USER_A, { joinedAt: new Date().toISOString() });
    await progress();
    const month = state.taskDeals.find((d) => d.period.startsWith("m"))!;
    expect(month.quests).not.toContain("m_play2");
  });
});

describe("swapping a task", () => {
  const swap = (app: Express, slot: number) =>
    request(app)
      .post("/api/v1/me/progress/quests/swap")
      .set(as(USER_A))
      .send({ slot });

  it("trades one undone weekly task for a new one, once a week", async () => {
    const { app, progress } = setup();
    const before = await progress();
    expect(before.quests.swapsLeft).toBe(1);
    const keys = before.quests.week.map((q: { key: string }) => q.key);

    const res = await swap(app, 1);
    expect(res.status).toBe(200);
    expect(res.body.swapsLeft).toBe(0);
    const swapped = res.body.week[1];
    expect(keys).not.toContain(swapped.key);
    expect(swapped).toMatchObject({ swapped: true, done: false });
    expect(res.body.week[0].key).toBe(keys[0]);

    // It holds, and there is no second swap this week.
    const after = await progress();
    expect(after.quests.week[1].key).toBe(swapped.key);
    expect(after.quests.swapsLeft).toBe(0);
    expect((await swap(app, 2)).status).toBe(409);
  });

  it("keeps a task that's done", async () => {
    const { app, progress, xp } = setup();
    const task = (await progress()).quests.week[0] as { key: string };
    const def = questDef(task.key)!;
    for (let i = 0; i < def.target; i++)
      await xp(USER_A, def.sources[0]!, `step:${i}`);

    expect((await swap(app, 0)).status).toBe(409);
    expect((await progress()).quests.swapsLeft).toBe(1);
  });

  it("takes a slot of 0 to 2 only", async () => {
    const { app } = setup();
    expect((await swap(app, 3)).status).toBe(422);
  });
});

describe("founding member", () => {
  it("is a badge that pays nothing", async () => {
    const { progress, state } = setup();
    state.progressMetrics.set(USER_A, { founding: 1 });
    const result = await progress();
    expect(result.unseen.badges).toEqual([
      expect.objectContaining({ badge: "founding_member", metal: 4 }),
    ]);
    expect(result.xp).toBe(0);
    expect(result.tokens).toBe(0);
  });
});

describe("invites", () => {
  const refer = (app: Express, user: string, username: string) =>
    request(app).post("/api/v1/me/referral").set(as(user)).send({ username });

  it("sends the new member a friend request from whoever invited them", async () => {
    const { app, state } = setup();
    expect((await refer(app, NEWBIE, "devuser")).status).toBe(204);

    expect(
      state.friendships.find((f) =>
        [f.user_a_id, f.user_b_id].includes(NEWBIE),
      ),
    ).toMatchObject({ status: "pending", requested_by: USER_A });
    const inbox = await request(app)
      .get("/api/v1/me/notifications")
      .set(as(NEWBIE));
    expect(
      inbox.body.data.find(
        (n: { kind: string }) => n.kind === "friend_request",
      ),
    ).toMatchObject({
      actor: expect.objectContaining({ username: "devuser" }),
      relation: "request-received",
    });
  });

  it("sends no request between people who are friends already", async () => {
    const { app, state } = setup({
      friendships: [buildFriendship({ user_b_id: NEWBIE, status: "accepted" })],
    });
    await refer(app, NEWBIE, "devuser");
    expect(
      state.friendships.filter((f) =>
        [f.user_a_id, f.user_b_id].includes(NEWBIE),
      ),
    ).toHaveLength(1);
    expect(
      state.notifications.some(
        (n) => n.user_id === NEWBIE && n.kind === "friend_request",
      ),
    ).toBe(false);
  });

  it("sends no request across a block", async () => {
    const { app, state } = setup({
      blocks: [
        {
          blocker_id: NEWBIE,
          blocked_id: USER_A,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
    });
    expect((await refer(app, NEWBIE, "devuser")).status).toBe(204);
    expect(
      state.friendships.some((f) =>
        [f.user_a_id, f.user_b_id].includes(NEWBIE),
      ),
    ).toBe(false);
  });

  it("shows who an invite is from, to anyone", async () => {
    const { app } = setup({
      profiles: [buildProfile({ profile_visibility: "private" })],
    });
    const res = await request(app).get("/api/v1/referrals/devuser");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      username: "devuser",
      avatarUrl: null,
      accent: expect.any(String),
      level: 1,
      frame: null,
      reward: { xp: REFERRAL.welcomeXp, tokens: REFERRAL.welcomeTokens },
    });
    expect((await request(app).get("/api/v1/referrals/nobody")).status).toBe(
      404,
    );
  });
});

describe("nudges", () => {
  afterEach(() => vi.useRealTimers());

  const FRIDAY = "2026-10-30T12:00:00.000Z";
  const cron = (app: Express, secret?: string) => {
    const req = request(app).get("/api/v1/cron/nudges");
    return secret ? req.set("Authorization", `Bearer ${secret}`) : req;
  };

  const atFriday = () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(FRIDAY));
    const built = setup();
    for (const p of built.state.profiles)
      p.last_seen_at = "2026-10-29T00:00:00.000Z";
    // Active last week, nothing yet this week.
    built.state.xpEvents.push({
      id: 900,
      user_id: USER_A,
      source: "rate",
      key: "rate:old",
      xp: 5,
      created_at: "2026-10-21T12:00:00.000Z",
    });
    return built;
  };

  it("raises a streak at risk once, and only for the cron secret", async () => {
    const { app, state } = atFriday();
    expect((await cron(app)).status).toBe(404);
    expect((await cron(app, "wrong")).status).toBe(404);

    expect((await cron(app, "test-cron-secret")).body).toEqual({
      members: 4,
      raised: 1,
      asked: 0,
      firstSteps: 0,
      gameOut: 0,
    });
    expect((await cron(app, "test-cron-secret")).body.raised).toBe(0);

    const inbox = await request(app)
      .get("/api/v1/me/notifications")
      .set(as(USER_A));
    expect(inbox.body.data[0]).toMatchObject({
      kind: "streak_at_risk",
      weeks: 1,
      shield: true,
      endsAt: "2026-11-02T00:00:00.000Z",
    });
    expect(
      state.notifications.filter((n) => n.kind === "streak_at_risk"),
    ).toHaveLength(1);
  });

  it("reads the nudge once the week has something in it", async () => {
    const { app, xp, progress, state } = atFriday();
    await cron(app, "test-cron-secret");
    await xp(USER_A, "rate", "rate:new");
    await progress();
    expect(
      state.notifications.find((n) => n.kind === "streak_at_risk")?.read_at,
    ).not.toBeNull();
  });

  it("never emails a reminder, whatever their switch says", async () => {
    const { app, state, email } = atFriday();
    state.profiles.find((p) => p.id === USER_A)!.email_prefs = {
      reminders: true,
    };
    await cron(app, "test-cron-secret");
    await email.flush();
    expect(email.sent).toEqual([]);
  });

  it("raises a reminder once when the job is delivered twice at the same moment", async () => {
    const { app, state } = atFriday();
    await Promise.all([
      cron(app, "test-cron-secret"),
      cron(app, "test-cron-secret"),
    ]);
    expect(
      state.notifications.filter((n) => n.kind === "streak_at_risk"),
    ).toHaveLength(1);
  });

  it("pushes a reminder once, and only to those who asked for reminders", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(FRIDAY));
    const recorder = createPushRecorder();
    const built = setup({}, recorder.sender);
    for (const p of built.state.profiles)
      p.last_seen_at = "2026-10-29T00:00:00.000Z";
    built.state.xpEvents.push({
      id: 900,
      user_id: USER_A,
      source: "rate",
      key: "rate:old",
      xp: 5,
      created_at: "2026-10-21T12:00:00.000Z",
    });
    built.state.pushSubscriptions.push({
      userId: USER_A,
      endpoint: "https://push.example/a",
      p256dh: "k",
      auth: "a",
      userAgent: null,
      createdAt: "2026-10-21T12:00:00.000Z",
    });

    await cron(built.app, "test-cron-secret");
    await built.email.flush();
    expect(recorder.sent).toEqual([]);

    // Asked after the bell already had it: the next week's goes.
    built.state.profiles.find((p) => p.id === USER_A)!.email_prefs = {
      reminders: true,
    };
    built.state.notifications = [];
    await cron(built.app, "test-cron-secret");
    await cron(built.app, "test-cron-secret");
    await built.email.flush();
    expect(recorder.sent.map((s) => s.payload.tag)).toEqual(["streak"]);
  });

  it("leaves out members not seen for two months", async () => {
    const { app, state } = atFriday();
    state.profiles.find((p) => p.id === USER_A)!.last_seen_at =
      "2026-07-01T00:00:00.000Z";
    expect((await cron(app, "test-cron-secret")).body).toMatchObject({
      members: 3,
      raised: 0,
    });
  });
});
