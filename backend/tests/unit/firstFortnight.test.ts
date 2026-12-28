import { describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { fortnightPick } from "../../src/modules/email/email.firstFortnight.js";
import type { FirstFortnightRow } from "../../src/types/database.types.js";
import { buildTestApp, USER_A, USER_B } from "../helpers/buildTestApp.js";
import { baseSeed } from "../helpers/fixtures.js";

const member = (over: Partial<FirstFortnightRow> = {}): FirstFortnightRow => ({
  user_id: USER_A,
  email: "a@example.test",
  username: "devuser",
  stage: "day_3",
  aim: "played",
  finished: true,
  seen_since: false,
  seen_lately: false,
  games: 5,
  rated: 3,
  unrated: 2,
  playing: 0,
  backlog: 0,
  wishlist_game: null,
  suggested_game: null,
  ...over,
});
const pick = (over: Partial<FirstFortnightRow>) => fortnightPick(member(over));

describe("which email someone is due", () => {
  it("asks on day 1 for the welcome to be finished, or its question answered", () => {
    expect(pick({ stage: "day_1", finished: false })).toEqual({
      kind: "carry_on",
    });
    expect(pick({ stage: "day_1", finished: false, aim: null })).toEqual({
      kind: "question",
    });
    expect(pick({ stage: "day_1" })).toBeNull();
  });

  it("suggests the next thing by what they came for", () => {
    expect(pick({})).toEqual({ kind: "rate", games: 2 });
    expect(pick({ aim: "around", unrated: 0 })).toEqual({ kind: "log" });
    expect(pick({ aim: "backlog", backlog: 4 })).toEqual({
      kind: "spin",
      games: 4,
    });
    expect(pick({ aim: "backlog" })).toEqual({ kind: "backlog" });
    expect(pick({ aim: "new", wishlist_game: 7, suggested_game: 8 })).toEqual({
      kind: "wishlist",
      gameId: 7,
    });
    expect(pick({ aim: "new", suggested_game: 8 })).toEqual({
      kind: "suggestion",
      gameId: 8,
    });
    expect(pick({ aim: "new" })).toBeNull();
    expect(pick({ aim: null })).toEqual({ kind: "question" });
  });

  it("leaves someone on day 3 alone with too few games, or it all done", () => {
    expect(pick({ games: 2 })).toBeNull();
    expect(pick({ games: 12, unrated: 0 })).toBeNull();
    expect(pick({ aim: "backlog", backlog: 4, playing: 1 })).toBeNull();
  });

  it("writes on days 7 and 14 only to those who haven't been in", () => {
    expect(pick({ stage: "day_7" })).not.toBeNull();
    expect(pick({ stage: "day_7", seen_since: true })).toBeNull();
    expect(pick({ stage: "day_14", seen_since: true })).not.toBeNull();
    expect(pick({ stage: "day_14", seen_lately: true })).toBeNull();
  });
});

describe("sending them", () => {
  const run = async (app: Express) =>
    (
      await request(app)
        .get("/api/v1/cron/nudges")
        .set("Authorization", "Bearer test-cron-secret")
    ).body.firstFortnight;

  it("sends each once, with a way to turn them off", async () => {
    const { app, state, email } = buildTestApp({ seed: baseSeed() });
    state.firstFortnight = [member()];
    expect(await run(app)).toBe(1);
    expect(email.sent[0]).toMatchObject({
      to: "a@example.test",
      subject: "What did you think of them?",
      headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
    expect(email.sent[0]!.text).toContain("Turn these off");
    expect(await run(app)).toBe(0);
    expect(email.sent).toHaveLength(1);
  });

  it("names a game from the catalogue, and says when it's the last", async () => {
    const { app, state, email } = buildTestApp({ seed: baseSeed() });
    const game = state.games[0]!;
    state.firstFortnight = [
      member({ aim: "new", stage: "day_14", suggested_game: game.id }),
    ];
    await run(app);
    expect(email.sent[0]!.subject).toBe(`Have you played ${game.title}?`);
    expect(email.sent[0]!.text).toContain("This is the last of these emails.");
  });

  it("keeps to thirty a day, and leaves the rest for tomorrow", async () => {
    const { app, state, email } = buildTestApp({ seed: baseSeed() });
    state.firstFortnight = Array.from({ length: 35 }, (_, i) =>
      member({ user_id: `member-${i}`, email: `${i}@example.test` }),
    );
    expect(await run(app)).toBe(30);
    // Run again the same day, it has had its share.
    expect(await run(app)).toBe(0);
    expect(email.sent).toHaveLength(30);
    // Tomorrow.
    for (const m of state.emailMessages)
      m.sent_at = new Date(
        Date.parse(m.sent_at) - 24 * 60 * 60_000,
      ).toISOString();
    expect(await run(app)).toBe(5);
  });

  it("gives back what it couldn't send", async () => {
    const { app, state, email } = buildTestApp({ seed: baseSeed() });
    state.firstFortnight = [member(), member({ user_id: USER_B })];
    email.failSends = true;
    expect(await run(app)).toBe(0);
    email.failSends = false;
    expect(await run(app)).toBe(2);
  });
});
