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
  buildMessage,
  buildProfile,
  buildThread,
} from "../helpers/fixtures.js";

const ADMIN = "44444444-4444-4444-8444-444444444444";
const MB = 1024 * 1024;

const event = (
  id: number,
  kind: string,
  at: string,
  data: Record<string, unknown> = {},
  actor: string | null = USER_A,
) => ({
  id,
  actor_id: actor,
  kind,
  game_id: 1,
  subject_id: null,
  data,
  created_at: at,
});

const FINISHED = { status: "played", playedStatus: "finished" };
const evening = [
  ...[1, 2, 3, 4].map((id) =>
    event(id, "log_added", `2026-06-01T20:0${id}:00.000Z`, FINISHED),
  ),
  event(5, "log_added", "2026-06-01T20:05:00.000Z", { status: "wishlist" }),
  event(6, "log_added", "2026-06-01T20:06:00.000Z", FINISHED, USER_B),
  // Already the 2nd in London, still the 1st in UTC.
  event(7, "log_added", "2026-06-01T23:30:00.000Z", FINISHED),
];

const setup = (overrides: object = {}) => {
  const base = baseSeed();
  const built = buildTestApp({
    seed: {
      ...base,
      profiles: [
        ...base.profiles,
        buildProfile({ id: ADMIN, username: "theadmin", is_admin: true }),
      ],
      ...overrides,
    },
  });
  const get = (path: string, user = ADMIN) =>
    request(built.app)
      .get(`/api/v1/admin${path}`)
      .set("Authorization", authHeader(user));
  return { ...built, get };
};

describe("the activity log, a run at a time", () => {
  const counts = (body: { data: { count: number; latest: { id: number } }[] }) =>
    body.data.map((r) => [r.latest.id, r.count]);

  it("makes one row of the same thing by the same person on the same day", async () => {
    const { get } = setup({ activityEvents: evening });
    const { body } = await get("/activity/runs?zone=Europe/London");
    expect(counts(body)).toEqual([
      [7, 1],
      [6, 1],
      [5, 1],
      [4, 4],
    ]);
    expect(body.data[3]).toMatchObject({
      startedAt: "2026-06-01T20:01:00.000Z",
      latest: { actor: { id: USER_A }, group: "logs" },
    });
    expect(body.data[3].samples).toHaveLength(4);
  });

  it("ends the day where the reader's does", async () => {
    const { get } = setup({ activityEvents: evening });
    const { body } = await get("/activity/runs");
    expect(counts(body)).toEqual([
      [7, 5],
      [6, 1],
      [5, 1],
    ]);
  });

  it("pages by run, and narrows as the log does", async () => {
    const { get } = setup({ activityEvents: evening });
    const zone = "zone=Europe/London";
    const first = await get(`/activity/runs?${zone}&limit=3`);
    expect(first.body.nextBefore).toBe(5);
    const last = await get(`/activity/runs?${zone}&limit=3&before=5`);
    expect(counts(last.body)).toEqual([[4, 4]]);
    expect(last.body.nextBefore).toBeNull();
    const one = await get(`/activity/runs?${zone}&userId=${USER_B}`);
    expect(counts(one.body)).toEqual([[6, 1]]);
    expect((await get("/activity/runs?group=shop")).body.data).toEqual([]);
  });

  it("opens a run into everything in it", async () => {
    const { get } = setup({ activityEvents: evening });
    const zone = "zone=Europe/London";
    const { body } = await get(`/activity/runs/4?${zone}&limit=3`);
    expect(body.data.map((e: { id: number }) => e.id)).toEqual([4, 3, 2]);
    const rest = await get(`/activity/runs/4?${zone}&limit=3&before=2`);
    expect(rest.body.data.map((e: { id: number }) => e.id)).toEqual([1]);
    expect(rest.body.nextBefore).toBeNull();
  });

  it("refuses a time zone that isn't one, and anyone but an admin", async () => {
    const { get } = setup({ activityEvents: evening });
    expect((await get("/activity/runs?zone=Mars/Base")).status).toBe(422);
    for (const path of ["/activity/runs", "/activity/runs/4"] )
      expect((await get(path, USER_A)).status).toBe(404);
  });
});

describe("threads nobody has answered", () => {
  const ago = (days: number) =>
    new Date(Date.now() - days * 86_400_000).toISOString();
  const waiting = async (overrides: object) => {
    const { get } = setup(overrides);
    const { body } = await get("/attention");
    return body.threads.map((t: { title: string }) => t.title);
  };
  const thread = (id: number, title: string, extra: object = {}) =>
    buildThread({ id, title, author_id: USER_A, created_at: ago(1), ...extra });
  const opening = (id: number, extra: object = {}) =>
    buildMessage({
      id: id * 10,
      thread_id: id,
      author_id: USER_A,
      is_opening: true,
      ...extra,
    });

  it("lists them until someone else replies", async () => {
    expect(
      await waiting({
        communityThreads: [thread(1, "Waiting"), thread(2, "Answered")],
        communityMessages: [
          opening(1),
          buildMessage({ id: 11, thread_id: 1, author_id: USER_A }),
          opening(2),
          buildMessage({ id: 21, thread_id: 2, author_id: USER_B }),
        ],
      }),
    ).toEqual(["Waiting"]);
  });

  it("lists the latest twenty, and says how many there are", async () => {
    const ids = Array.from({ length: 23 }, (_, i) => i + 1);
    const { get } = setup({
      communityThreads: ids.map((id) => thread(id, `Thread ${id}`)),
      communityMessages: ids.map((id) => opening(id)),
    });
    const { body } = await get("/attention");
    expect(body.threads).toHaveLength(20);
    expect(body.threadCount).toBe(23);
  });

  it("leaves out an admin's own, one taken down and one long gone by", async () => {
    expect(
      await waiting({
        communityThreads: [
          thread(1, "The admin's", { author_id: ADMIN }),
          thread(2, "Taken down"),
          thread(3, "Last month", { created_at: ago(30) }),
        ],
        communityMessages: [
          opening(1, { author_id: ADMIN }),
          opening(2, { deleted_at: ago(0) }),
          opening(3),
        ],
      }),
    ).toEqual([]);
  });
});

describe("the database's size", () => {
  const day = (back: number) =>
    new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);

  it("is on Health, with its pace and when it fills up", async () => {
    const { get } = setup({
      databaseBytes: 300 * MB,
      databaseSizes: [
        { day: day(60), bytes: 1 * MB },
        { day: day(20), bytes: 200 * MB },
      ],
    });
    const { size } = (await get("/health")).body.database;
    expect(size).toMatchObject({ bytes: 300 * MB, limit: 500 * MB });
    // Two months ago is drawn, but doesn't count towards the pace.
    expect(size.days).toHaveLength(2);
    expect(size.perDay).toBeGreaterThan(4.5 * MB);
    expect(size.fullOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("says which tables take the most room, to an admin alone", async () => {
    const { get } = setup();
    expect((await get("/health/tables")).body.data[0]).toEqual({
      name: "games",
      bytes: 48_000,
      indexBytes: 35_000,
      rows: 3600,
    });
    expect((await get("/health/tables", USER_A)).status).toBe(404);
  });

  it("doesn't take Health down with it", async () => {
    const { get, repos } = setup();
    repos.admin.databaseBytes = async () => {
      throw new Error("no");
    };
    const { status, body } = await get("/health");
    expect(status).toBe(200);
    expect(body.database).toMatchObject({ ok: true, size: null });
    expect((await get("/attention")).body).toMatchObject({
      databaseFull: null,
      threads: [],
    });
  });

  it("needs the admin from four fifths full", async () => {
    const at = async (mb: number) =>
      (await setup({ databaseBytes: mb * MB }).get("/attention")).body
        .databaseFull;
    expect(await at(399)).toBeNull();
    expect(await at(450)).toBe(0.9);
  });
});
