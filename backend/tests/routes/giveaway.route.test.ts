import { describe, expect, it } from "vitest";
import request from "supertest";
import { giveawayReminder } from "@playrates/shared";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildEvent, buildProfile } from "../helpers/fixtures.js";

const ADMIN = "33333333-3333-3333-3333-333333333333";
const PRIVATE = "44444444-4444-4444-4444-444444444444";
const SLUG = "100-users-giveaway";
const DAY = 86_400_000;
const daysFromNow = (days: number) =>
  new Date(Date.now() + days * DAY).toISOString();

const friendOf = (id: string, n: number, days = -1) =>
  buildProfile({
    id: `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`,
    username: `friend${n}`,
    referred_by: id,
    created_at: daysFromNow(days),
  });

/** On for a week already with three left: A has brought two, a private
 *  member three, and B one from before it began. */
const seed = ({
  endsAt = daysFromNow(20),
  announced = false,
  published = true,
  extra = {},
}: {
  endsAt?: string;
  announced?: boolean;
  published?: boolean;
  extra?: object;
} = {}) => ({
  ...baseSeed(),
  profiles: [
    buildProfile({ id: USER_A, username: "devuser" }),
    buildProfile({ id: USER_B, username: "frienduser" }),
    buildProfile({ id: ADMIN, username: "calbgyn", is_admin: true }),
    buildProfile({
      id: PRIVATE,
      username: "quiet",
      profile_visibility: "private",
      avatar_url: "https://cdn.test/quiet.webp",
    }),
    friendOf(USER_A, 1),
    friendOf(USER_A, 2),
    friendOf(PRIVATE, 3),
    friendOf(PRIVATE, 4),
    friendOf(PRIVATE, 5),
    friendOf(USER_B, 6, -100),
  ],
  events: [
    buildEvent({
      id: 5,
      slug: SLUG,
      kind: "giveaway",
      name: "100 users giveaway",
      about: "A thank you.",
      starts_at: daysFromNow(-30),
      ends_at: endsAt,
      logo: null,
      watch_url: null,
      published_at: published ? daysFromNow(-30) : null,
    }),
  ],
  giveaway: {
    giveaways: [{ event_id: 5, draw_prize: 20, invite_prize: 10 }],
    exclusions: [
      { event_id: 5, user_id: ADMIN, prize: "draw" as const },
      { event_id: 5, user_id: ADMIN, prize: "invites" as const },
    ],
    sends: announced
      ? [{ event_id: 5, stage: "start", sent_at: daysFromNow(-7) }]
      : [],
  },
  ...extra,
});

const setup = (options: Parameters<typeof seed>[0] = {}) => {
  const built = buildTestApp({ seed: seed(options) });
  const cron = async () => {
    const res = await request(built.app)
      .get("/api/v1/cron/giveaway")
      .set("Authorization", "Bearer test-cron-secret");
    await built.email.flush();
    return res;
  };
  const as = (user: string) => ({ Authorization: authHeader(user) });
  const page = async () =>
    (await request(built.app).get(`/api/v1/events/${SLUG}`)).body;
  const kinds = (user: string) =>
    built.state.notifications
      .filter((n) => n.user_id === user)
      .map((n) => n.kind);
  return { ...built, cron, as, page, kinds };
};

const ADMIN_PATH = "/api/v1/admin/events/5/giveaway";

describe("a giveaway's page", () => {
  it("counts a ticket for everyone in it and one for each friend since it began", async () => {
    const { page } = setup();

    const event = await page();

    expect(event.giveaway).toMatchObject({
      drawPrize: 20,
      invitePrize: 10,
      // Everyone but the admin.
      entrants: 9,
      // A total would read as the most you can have.
      tickets: null,
      drawnAt: null,
      winners: { draw: null, invites: [] },
      faces: [],
    });
  });

  it("keeps a private member's place on the leaderboard without naming them", async () => {
    const { page } = setup();

    const { giveaway } = await page();

    expect(giveaway.board).toEqual([
      { rank: 1, friends: 3, person: null },
      {
        rank: 2,
        friends: 2,
        person: expect.objectContaining({ username: "devuser", open: true }),
      },
    ]);
    expect(JSON.stringify(giveaway)).not.toContain("quiet");
  });

  it("is the giveaway home shows, and never home's other event", async () => {
    const { app } = setup();

    const giveaway = await request(app).get("/api/v1/events/giveaway");
    const current = await request(app).get("/api/v1/events/current");

    expect(giveaway.body.slug).toBe(SLUG);
    expect(current.body).toBeNull();
  });

  it("says the prizes and when it ends in the page's own HTML", async () => {
    const { app } = setup({ endsAt: "2099-01-27T20:00:00Z" });

    const response = await request(app).get(`/events/${SLUG}`);

    expect(response.text).toContain("£20 Steam gift card");
    expect(response.text).toContain("27 January at 20:00 UK time");
  });
});

describe("your own tickets", () => {
  it("are yours alone, and need you signed in", async () => {
    const { app, as } = setup();
    const path = `/api/v1/me/events/${SLUG}/tickets`;

    expect((await request(app).get(path)).status).toBe(401);
    expect((await request(app).get(path).set(as(USER_A))).body).toEqual({
      tickets: 3,
      friends: 2,
      rank: 2,
      place: 2,
      excluded: false,
    });
    expect((await request(app).get(path).set(as(ADMIN))).body).toMatchObject({
      excluded: true,
    });
  });

  it("answers 404 for a draft and for no such giveaway", async () => {
    const { app, as } = setup({ published: false });
    const at = (slug: string) =>
      request(app).get(`/api/v1/me/events/${slug}/tickets`).set(as(USER_A));

    expect((await at(SLUG)).status).toBe(404);
    expect((await at("nothing")).status).toBe(404);
  });
});

describe("a friend joining while it's on", () => {
  const NEWBIE = "99999999-9999-4999-8999-999999999999";
  const join = async (
    options: Parameters<typeof seed>[0],
    username: string,
  ) => {
    const built = setup(options);
    built.state.profiles.push(
      buildProfile({
        id: NEWBIE,
        username: "newbie",
        created_at: new Date().toISOString(),
      }),
    );
    const res = await request(built.app)
      .post("/api/v1/me/referral")
      .set(built.as(NEWBIE))
      .send({ username });
    expect(res.status).toBe(204);
    await built.email.flush();
    return built;
  };

  it("says the ticket in place of the usual word, and doesn't email at four", async () => {
    const { state, kinds, email } = await join({}, "devuser");

    expect(kinds(USER_A)).toEqual(["giveaway_friends"]);
    expect(state.notifications[0]!.data).toMatchObject({
      count: 1,
      names: ["newbie"],
      tickets: 4,
      slug: SLUG,
    });
    expect(email.sent.some((m) => m.subject.includes("tickets"))).toBe(false);
  });

  it("emails at five tickets", async () => {
    const { email } = await join({}, "quiet");

    expect(email.sent.map((m) => m.subject)).toContain(
      "You have 5 tickets in our 100 users giveaway",
    );
  });

  it("goes back to the usual word once it's over, or for someone left out", async () => {
    const over = await join({ endsAt: daysFromNow(-1) }, "devuser");
    expect(over.kinds(USER_A)).toContain("referral_joined");

    const left = await join({}, "calbgyn");
    expect(left.kinds(ADMIN)).toEqual(["referral_joined"]);
  });
});

describe("finishing the welcome while it's on", () => {
  const NEWCOMER = "99999999-9999-4999-8999-999999999999";
  const finish = async (options: Parameters<typeof seed>[0]) => {
    const built = setup(options);
    built.state.profiles.push(
      buildProfile({
        id: NEWCOMER,
        username: "newbie",
        onboarded_at: null,
        created_at: new Date().toISOString(),
      }),
    );
    const res = await request(built.app)
      .post("/api/v1/profiles/me/onboarded")
      .set(built.as(NEWCOMER));
    expect(res.status).toBe(200);
    return built;
  };

  it("has their ticket in the bell already, and the hourly job doesn't say it twice", async () => {
    const { kinds, cron } = await finish({ announced: true });
    expect(kinds(NEWCOMER)).toEqual(["giveaway_started"]);

    await cron();
    expect(kinds(NEWCOMER)).toEqual(["giveaway_started"]);
  });

  it("says nothing before it's announced or once it's over", async () => {
    expect((await finish({})).kinds(NEWCOMER)).toEqual([]);
    const over = await finish({ announced: true, endsAt: daysFromNow(-1) });
    expect(over.kinds(NEWCOMER)).toEqual([]);
  });
});

describe("telling everyone", () => {
  it("is an admin's to do, once, to every ticket holder and the news list", async () => {
    const { app, as, kinds, email } = setup();
    const announce = (user: string) =>
      request(app).post(`${ADMIN_PATH}/announce`).set(as(user));

    expect((await announce(USER_A)).status).toBe(404);
    const first = await announce(ADMIN);
    expect(first.status).toBe(200);
    expect(first.body.announcedAt).not.toBeNull();
    await announce(ADMIN);

    expect(kinds(USER_A)).toEqual(["giveaway_started"]);
    expect(kinds(ADMIN)).toEqual([]);
    expect(email.broadcasts).toHaveLength(1);
    expect(email.broadcasts[0]!.subject).toBe(
      "You have a ticket to our 100 users giveaway",
    );
  });

  it("shows the admin who'll be told and the email itself before it goes", async () => {
    const { app, as, email, state } = setup();
    const view = async () =>
      (await request(app).get(ADMIN_PATH).set(as(ADMIN))).body;

    const before = await view();
    // Everyone but the admin, who can't win.
    expect(before.toNotify).toBe(9);
    expect(before.email.subject).toBe(
      "You have a ticket to our 100 users giveaway",
    );
    expect(before.email.html).toContain("£20 Steam gift card");
    expect(email.broadcasts).toHaveLength(0);
    expect(state.notifications).toHaveLength(0);

    await request(app).post(`${ADMIN_PATH}/announce`).set(as(ADMIN));
    expect(email.broadcasts[0]!.subject).toBe(before.email.subject);
    expect(await view()).toMatchObject({ toNotify: 0, email: null });
  });

  it("can be tried again when the email fails, without the bell saying it early", async () => {
    const { app, as, kinds, email } = setup();
    email.failSends = true;
    const failed = await request(app)
      .post(`${ADMIN_PATH}/announce`)
      .set(as(ADMIN));
    expect(failed.status).toBeGreaterThanOrEqual(500);
    expect(kinds(USER_A)).toEqual([]);

    email.failSends = false;
    await request(app).post(`${ADMIN_PATH}/announce`).set(as(ADMIN));

    expect(email.broadcasts).toHaveLength(1);
    expect(kinds(USER_A)).toEqual(["giveaway_started"]);
  });

  it("waits for it to be published and on", async () => {
    const { app, as } = setup({ published: false });

    const response = await request(app)
      .post(`${ADMIN_PATH}/announce`)
      .set(as(ADMIN));

    expect(response.status).toBe(422);
  });
});

describe("the hourly job", () => {
  it("says nothing to anyone until it's been announced", async () => {
    const { cron, state } = setup({ endsAt: daysFromNow(2) });

    expect((await cron()).status).toBe(200);

    expect(state.notifications).toEqual([]);
  });

  it("tells whoever has joined since, once each", async () => {
    const { cron, state, kinds } = setup({ announced: true });
    await cron();
    state.profiles.push(friendOf(USER_B, 7));
    await cron();
    await cron();

    expect(kinds(state.profiles.at(-1)!.id)).toEqual(["giveaway_started"]);
    expect(kinds(USER_A)).toEqual(["giveaway_started"]);
  });

  it("reminds everyone as the end nears, and emails only a week and a day before", async () => {
    const week = setup({ announced: true, endsAt: daysFromNow(6.9) });
    await week.cron();
    await week.cron();
    expect(week.kinds(USER_A).filter((k) => k === "giveaway_ending")).toEqual([
      "giveaway_ending",
    ]);
    expect(week.email.broadcasts.map((b) => b.subject)).toEqual([
      "100 users giveaway: one week left to win",
    ]);

    const three = setup({ announced: true, endsAt: daysFromNow(2.9) });
    await three.cron();
    expect(three.kinds(USER_A)).toContain("giveaway_ending");
    expect(three.email.broadcasts).toEqual([]);
  });

  it("draws once it's over, tells the winners by email too, then everyone", async () => {
    const { cron, state, kinds, email } = setup({
      announced: true,
      endsAt: daysFromNow(-0.01),
    });

    await cron();
    await cron();

    // Three friends and four tickets: the fake draw takes the most.
    expect(state.giveaway.winners).toHaveLength(2);
    expect(kinds(PRIVATE).sort()).toEqual([
      "giveaway_results",
      "giveaway_won",
      "giveaway_won",
    ]);
    expect(kinds(USER_A)).toEqual(["giveaway_results"]);
    expect(
      email.sent.map((m) => m.subject).filter((s) => s.startsWith("You won")),
    ).toEqual(
      expect.arrayContaining([
        "You won a £20 Steam gift card",
        "You won a £10 Steam gift card",
      ]),
    );
  });

  it("emails a winner who has every email turned off", async () => {
    const { cron, state, email } = setup({ endsAt: daysFromNow(-0.01) });
    const winner = state.profiles.find((p) => p.id === PRIVATE)!;
    winner.email_prefs = { all: false };

    await cron();

    expect(email.sent.map((m) => m.subject)).toContain(
      "You won a £20 Steam gift card",
    );
  });

  it("needs the cron's secret", async () => {
    const { app } = setup();
    expect((await request(app).get("/api/v1/cron/giveaway")).status).toBe(404);
  });
});

describe("the reminder that's due", () => {
  it("is the latest passed, and none before two weeks or after the end", () => {
    const ends = "2027-01-27T20:00:00Z";
    const at = (iso: string) => giveawayReminder(ends, new Date(iso));
    expect(at("2027-01-10T00:00:00Z")).toBeNull();
    expect(at("2027-01-14T00:00:00Z")).toBe(14);
    expect(at("2027-01-21T00:00:00Z")).toBe(7);
    expect(at("2027-01-25T00:00:00Z")).toBe(3);
    expect(at("2027-01-27T19:00:00Z")).toBe(1);
    expect(at("2027-01-27T20:00:00Z")).toBeNull();
  });
});

describe("once it's over", () => {
  it("draws for whoever looks first, and names a private winner without their picture", async () => {
    const { page } = setup({ endsAt: daysFromNow(-0.01) });

    const first = await page();
    const again = await page();

    expect(first.giveaway.winners.draw.person).toEqual({
      username: "quiet",
      avatarUrl: null,
      accent: expect.any(String),
      open: false,
    });
    expect(first.giveaway.drawnAt).toBe(again.giveaway.drawnAt);
    expect(first.giveaway.tickets).toBe(14);
    // The wheel's faces are only those anyone may see.
    const faces = first.giveaway.faces.map(
      (f: { username: string }) => f.username,
    );
    expect(faces).toContain("devuser");
    expect(faces).not.toContain("quiet");
    expect(faces).not.toContain("calbgyn");
  });

  it("gives the second prize to both of two who are level", async () => {
    const built = setup({ endsAt: daysFromNow(-0.01) });
    built.state.profiles.push(friendOf(USER_A, 7));

    const { giveaway } = await built.page();

    expect(
      giveaway.winners.invites
        .map((w: { person: { username: string } }) => w.person.username)
        .sort(),
    ).toEqual(["devuser", "quiet"]);
    expect(giveaway.board.map((b: { rank: number }) => b.rank)).toEqual([1, 1]);
  });

  it("never draws a draft", async () => {
    const { cron, state } = setup({
      endsAt: daysFromNow(-0.01),
      published: false,
    });
    await cron();
    expect(state.giveaway.winners).toEqual([]);
  });

  it("takes a winner's name off when asked", async () => {
    const { app, as, page, state } = setup({ endsAt: daysFromNow(-0.01) });
    await page();
    const { id } = state.giveaway.winners.find((w) => w.prize === "draw")!;

    await request(app)
      .put(`${ADMIN_PATH}/winners/${id}`)
      .set(as(ADMIN))
      .send({ named: false });

    expect((await page()).giveaway.winners.draw.person).toMatchObject({
      username: null,
      open: false,
    });
  });

  it("picks again only after a week without an answer, and never the same person", async () => {
    const { app, as, page, state, kinds, email } = setup({
      endsAt: daysFromNow(-0.01),
    });
    await page();
    const { id } = state.giveaway.winners.find((w) => w.prize === "draw")!;
    const redraw = () =>
      request(app).post(`${ADMIN_PATH}/winners/${id}/redraw`).set(as(ADMIN));

    expect((await redraw()).status).toBe(422);

    for (const w of state.giveaway.winners) w.drawn_at = daysFromNow(-8);
    const response = await redraw();
    await email.flush();

    expect(response.status).toBe(200);
    expect((await page()).giveaway.winners.draw.person.username).toBe(
      "devuser",
    );
    expect(kinds(USER_A)).toEqual(["giveaway_won"]);
    expect(
      response.body.winners.filter(
        (w: { replacedAt: string | null }) => w.replacedAt,
      ),
    ).toHaveLength(1);
  });

  it("has nobody to replace before it's drawn", async () => {
    const { app, as } = setup();
    const response = await request(app)
      .post(`${ADMIN_PATH}/winners/1/redraw`)
      .set(as(ADMIN));
    expect(response.status).toBe(404);
  });

  it("keeps the result when the winner leaves, without their name", async () => {
    const { app, as, page } = setup({ endsAt: daysFromNow(-0.01) });
    const before = await page();

    await request(app)
      .delete("/api/v1/profiles/me")
      .set(as(PRIVATE))
      .send({ username: "quiet" });

    const after = await page();
    expect(after.giveaway.drawnAt).toBe(before.giveaway.drawnAt);
    expect(after.giveaway.winners.draw.person.username).toBeNull();
    expect(after.giveaway.entrants).toBe(before.giveaway.entrants);
  });
});

describe("a giveaway from admin", () => {
  it("is closed to everyone else", async () => {
    const { app, as } = setup();
    expect((await request(app).get(ADMIN_PATH)).status).toBe(401);
    expect((await request(app).get(ADMIN_PATH).set(as(USER_A))).status).toBe(
      404,
    );
    const put = await request(app)
      .put(`${ADMIN_PATH}/excluded`)
      .set(as(USER_A))
      .send({ username: "frienduser", prizes: ["draw"] });
    expect(put.status).toBe(404);
  });

  it("leaves an account out of either prize, and puts it back", async () => {
    const { app, as, page } = setup();
    const both = ["draw", "invites"];
    const change = (username: string, prizes: string[]) =>
      request(app)
        .put(`${ADMIN_PATH}/excluded`)
        .set(as(ADMIN))
        .send({ username, prizes });

    const out = await change("quiet", ["draw"]);
    expect(out.body.excluded).toEqual([
      { username: "calbgyn", prizes: both },
      { username: "quiet", prizes: ["draw"] },
    ]);
    // Out of the draw and its tickets, and still first for friends invited.
    expect(out.body.tickets).toBe(10);
    expect((await page()).giveaway).toMatchObject({ entrants: 8 });
    expect((await page()).giveaway.board[0]).toMatchObject({ friends: 3 });

    await change("quiet", both);
    expect((await page()).giveaway.board[0]).toMatchObject({ friends: 2 });

    expect((await change("quiet", [])).body.excluded).toEqual([
      { username: "calbgyn", prizes: both },
    ]);
    expect((await change("nobody", both)).status).toBe(404);
  });

  it("starts with the admins left out, and needs an end", async () => {
    const { app, as } = setup({ extra: { events: [] } });
    const make = (body: object) =>
      request(app)
        .post("/api/v1/admin/events")
        .set(as(ADMIN))
        .send({
          kind: "giveaway",
          slug: "another",
          name: "Another",
          startsAt: daysFromNow(1),
          giveaway: { drawPrize: 20, invitePrize: 10 },
          ...body,
        });

    expect((await make({})).status).toBe(422);
    const made = await make({ endsAt: daysFromNow(9) });
    expect(made.status).toBe(201);
    const view = await request(app)
      .get(`/api/v1/admin/events/${made.body.id}/giveaway`)
      .set(as(ADMIN));
    expect(view.body.excluded).toEqual([
      { username: "calbgyn", prizes: ["draw", "invites"] },
    ]);
  });

  it("answers 404 for an event of another kind", async () => {
    const { app, as } = setup({ extra: { events: [buildEvent({ id: 5 })] } });
    const response = await request(app)
      .post(`${ADMIN_PATH}/announce`)
      .set(as(ADMIN));
    expect(response.status).toBe(404);
  });
});
