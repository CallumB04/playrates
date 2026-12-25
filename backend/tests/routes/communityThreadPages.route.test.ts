import { describe, expect, it } from "vitest";
import request from "supertest";
import type { CommunityMessage, ThreadDetail } from "@playrates/shared";
import {
  authHeader,
  buildTestApp,
  USER_A,
  USER_B,
} from "../helpers/buildTestApp.js";
import { baseSeed, buildMessage, buildThread } from "../helpers/fixtures.js";

const at = (minute: number) =>
  new Date(Date.UTC(2026, 10, 1, 12, minute)).toISOString();

/** Thirty top-level replies, 101 to 130, with 501 and 502 under 115. */
const longThread = () => ({
  ...baseSeed(),
  communityThreads: [buildThread(), buildThread({ id: 2 })],
  communityMessages: [
    buildMessage({ id: 1, is_opening: true, created_at: at(0) }),
    ...Array.from({ length: 30 }, (_, i) =>
      buildMessage({
        id: 101 + i,
        author_id: i % 2 ? USER_A : USER_B,
        // Two at a time share a moment, so only the id puts them in order.
        created_at: at(1 + Math.floor(i / 2)),
      }),
    ),
    buildMessage({ id: 501, parent_id: 115, created_at: at(50) }),
    buildMessage({ id: 502, parent_id: 115, created_at: at(51) }),
    buildMessage({ id: 900, thread_id: 2, is_opening: true }),
  ],
});

const PATH = "/api/v1/community/threads/1";
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ids = (messages: CommunityMessage[]) => messages.map((m) => m.id);

const reader = (
  seed: NonNullable<Parameters<typeof buildTestApp>[0]>["seed"] = longThread(),
) => {
  const built = buildTestApp({ seed });
  const read = async (query = "", viewer?: string) => {
    const response = await request(built.app)
      .get(`${PATH}${query}`)
      .set(viewer ? { Authorization: authHeader(viewer) } : {});
    expect(response.status).toBe(200);
    return response.body as ThreadDetail;
  };
  return { ...built, read };
};

describe("reading a thread in parts", () => {
  it("still answers with the whole thread to a tab that asks the old way", async () => {
    const { read } = reader();
    const whole = await read();
    expect(ids(whole.messages)).toEqual([1, ...range(101, 130)]);
    expect(whole).not.toHaveProperty("nextAfter");
  });

  it("goes from start to end with nothing missed or repeated", async () => {
    const { read } = reader();
    const first = await read("?limit=12");
    expect(first.previousBefore).toBeNull();
    expect(first.thread.messageCount).toBe(33);

    const seen: number[] = [];
    let part = first;
    for (;;) {
      // The opening message comes with every part.
      expect(part.messages[0]!.isOpening).toBe(true);
      seen.push(...ids(part.messages.slice(1)));
      if (part.nextAfter === null) break;
      part = await read(`?limit=12&after=${part.nextAfter}`);
    }
    expect(seen).toEqual(range(101, 130));
  });

  it("brings each message's replies with it", async () => {
    const { read } = reader();
    const part = await read("?limit=5&after=113");
    const answered = part.messages.find((m) => m.id === 115)!;
    expect(ids(answered.replies)).toEqual([501, 502]);
  });

  it("opens at the message a link names, even a reply to another", async () => {
    const { read } = reader();
    for (const [named, shown] of [
      [115, 115],
      [502, 115],
    ]) {
      const part = await read(`?limit=10&around=${named}`);
      expect(ids(part.messages)).toEqual([1, ...range(110, 119)]);
      expect(ids(part.messages)).toContain(shown);
      expect(part.nextAfter).toBe(119);
      expect(part.previousBefore).toBe(110);
    }
  });

  it("fills the part from above when the message is among the last", async () => {
    const { read } = reader();
    const part = await read("?limit=10&around=130");
    expect(ids(part.messages)).toEqual([1, ...range(121, 130)]);
    expect(part.nextAfter).toBeNull();
    expect(part.previousBefore).toBe(121);
  });

  it("reads back up from there to the start", async () => {
    const { read } = reader();
    const above = await read("?limit=8&before=110");
    expect(ids(above.messages)).toEqual([1, ...range(102, 109)]);
    expect(above.nextAfter).toBe(109);
    const top = await read(`?limit=8&before=${above.previousBefore}`);
    expect(ids(top.messages)).toEqual([1, 101]);
    expect(top.previousBefore).toBeNull();
  });

  it("starts from the top for a message that isn't in the thread", async () => {
    const { read } = reader();
    for (const id of [900, 99999, 1]) {
      const part = await read(`?limit=3&around=${id}`);
      expect(ids(part.messages), String(id)).toEqual([1, 101, 102, 103]);
      expect(part.previousBefore).toBeNull();
    }
  });

  it("carries on past a message deleted since", async () => {
    const seed = longThread();
    const gone = seed.communityMessages.find((m) => m.id === 112)!;
    gone.deleted_at = at(59);
    gone.body = null;
    const { read } = reader(seed);
    expect(ids((await read("?limit=3&after=112")).messages)).toEqual([
      1, 113, 114, 115,
    ]);
  });

  it("hides the blocked, and never takes a run of them for the end", async () => {
    const seed = longThread();
    for (const m of seed.communityMessages)
      if (m.id >= 101 && m.id <= 106) m.author_id = USER_B;
    const { read } = reader({
      ...seed,
      blocks: [{ blocker_id: USER_B, blocked_id: USER_A, created_at: at(0) }],
    });

    const part = await read("?limit=4", USER_A);
    expect(ids(part.messages)).toEqual([1]);
    expect(part.nextAfter).toBe(104);
    const next = await read("?limit=8&after=104", USER_A);
    expect(ids(next.messages)).toEqual([1, 108, 110, 112]);
    // 115 is theirs, so the answers to it go too.
    const deep = await read("?limit=5&around=501", USER_A);
    expect(JSON.stringify(deep.messages)).not.toMatch(/"id":(115|501|502),/);
  });

  it("refuses a part of a thread the reader can't open", async () => {
    const seed = longThread();
    seed.games[0]!.has_sexual_content = true;
    const { app } = buildTestApp({ seed });
    const response = await request(app).get(`${PATH}?limit=5`);
    expect(response.status).toBe(404);
  });

  it("gives the patch notes whole", async () => {
    const seed = longThread();
    seed.communityThreads[0]!.subject_kind = "patch_notes";
    seed.communityThreads[0]!.game_id = null;
    const { read } = reader(seed);
    const part = await read("?limit=5&around=115");
    expect(part.messages).toHaveLength(31);
    expect(part).toMatchObject({ nextAfter: null, previousBefore: null });
  });
});
