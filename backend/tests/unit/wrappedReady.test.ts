import { describe, expect, it } from "vitest";
import {
  createWrappedReady,
  WRAPPED_READY_BATCH,
  wrappedBroadcastKey,
  wrappedReadyKey,
  wrappedPublishedKey,
} from "../../src/modules/wrapped/wrapped.ready.js";
import { SAMPLE_SITE_YEAR } from "../helpers/emailSamples.js";
import type { NotificationDraft } from "../../src/modules/notifications/notifications.repository.js";

const build = (members: string[], { emailed = true, sent = true } = {}) => {
  const asked: { year: number; since: string; minGames: number }[] = [];
  const batches: NotificationDraft[][] = [];
  const settings = new Map<string, unknown>(
    sent ? [[wrappedPublishedKey(2026), "2026-12-10T09:00:00.000Z"]] : [],
  );
  const broadcasts: unknown[] = [];
  const ready = createWrappedReady(
    {
      async readyMembers(year, since, minGames) {
        asked.push({ year, since, minGames });
        return members;
      },
      openedOwn: async () => [],
      async forYear() {
        throw new Error("not asked when telling everyone");
      },
      async siteYear() {
        return SAMPLE_SITE_YEAR;
      },
    },
    {
      async raiseOnce(drafts) {
        batches.push(drafts);
        return drafts.slice(1);
      },
      holdersOf: async () => [],
    },
    {
      async getSetting<T>(key: string) {
        return (settings.get(key) as T | undefined) ?? null;
      },
      async setSetting(key, value) {
        settings.set(key, value);
      },
      async claimSetting(key, value) {
        if (settings.has(key)) return false;
        settings.set(key, value);
        return true;
      },
      async clearSetting(key) {
        settings.delete(key);
      },
    },
    {
      async broadcastNews(content) {
        broadcasts.push(content);
        return { emailed, broadcastId: null };
      },
      newsAudience: async () => [],
      sentTo: async () => [],
    },
    { findById: async () => null },
  );
  return { ready, asked, batches, settings, broadcasts };
};

describe("createWrappedReady", () => {
  it("raises a big year in batches, keyed to the year", async () => {
    const members = Array.from(
      { length: WRAPPED_READY_BATCH * 2 + 3 },
      (_, i) => `member-${i}`,
    );
    const { ready, asked, batches } = build(members);

    expect(await ready.announce(new Date("2027-01-02T17:00:00Z"))).toEqual({
      year: 2026,
      members: members.length,
      raised: members.length - 3,
      emailed: true,
    });
    expect(batches.map((b) => b.length)).toEqual([
      WRAPPED_READY_BATCH,
      WRAPPED_READY_BATCH,
      3,
    ]);
    expect(batches[0]![0]).toEqual({
      userId: "member-0",
      kind: "wrapped_ready",
      data: { year: 2026 },
      dedupeKey: wrappedReadyKey(2026),
    });
    expect(asked).toEqual([
      { year: 2026, since: "2026-10-04T17:00:00.000Z", minGames: 3 },
    ]);
  });

  it("asks nothing outside the window", async () => {
    const { ready, asked } = build(["member-0"]);
    expect(await ready.announce(new Date("2027-01-16T17:00:00Z"))).toEqual({
      year: null,
      members: 0,
      raised: 0,
      emailed: false,
    });
    expect(asked).toEqual([]);
  });

  it("broadcasts the year once, remembering it only once it went", async () => {
    const quiet = build([], { emailed: false });
    await quiet.ready.announce(new Date("2026-12-10T17:00:00Z"));
    await quiet.ready.announce(new Date("2026-12-11T17:00:00Z"));
    expect(quiet.broadcasts).toHaveLength(2);
    expect(quiet.settings.has(wrappedBroadcastKey(2026))).toBe(false);

    const { ready, broadcasts, settings } = build([]);
    await ready.announce(new Date("2026-12-10T17:00:00Z"));
    await ready.announce(new Date("2026-12-11T17:00:00Z"));
    expect(broadcasts).toEqual([
      { kind: "wrapped", year: 2026, site: SAMPLE_SITE_YEAR },
    ]);
    expect(settings.get(wrappedBroadcastKey(2026))).toBe(
      "2026-12-10T17:00:00.000Z",
    );
  });

  it("broadcasts once between runs that overlap", async () => {
    const { ready, broadcasts } = build(["member-0"]);
    const at = new Date("2026-12-10T17:00:00Z");
    const runs = await Promise.all([
      ready.announce(at),
      ready.announce(at),
      ready.publish(at),
    ]);
    expect(broadcasts).toHaveLength(1);
    expect(runs.slice(0, 2).map((r) => "raised" in r && r.emailed)).toContain(
      true,
    );
  });

  it("tells nobody else once the year's email has gone", async () => {
    const members = ["member-0"];
    const { ready, asked, batches, broadcasts } = build(members);
    await ready.announce(new Date("2026-12-22T09:19:00Z"));
    members.push("member-1");

    expect(await ready.announce(new Date("2026-12-22T17:00:00Z"))).toEqual({
      year: 2026,
      members: 0,
      raised: 0,
      emailed: false,
    });
    expect(asked).toHaveLength(1);
    expect(batches).toHaveLength(1);
    expect(broadcasts).toHaveLength(1);
  });

  it("tells nobody, by bell or email, until an admin has sent it", async () => {
    const { ready, asked, batches, broadcasts } = build(["member-0"], {
      sent: false,
    });
    expect(await ready.announce(new Date("2026-12-12T17:00:00Z"))).toEqual({
      year: 2026,
      members: 0,
      raised: 0,
      emailed: false,
    });
    expect(asked).toEqual([]);
    expect(batches).toEqual([]);
    expect(broadcasts).toEqual([]);
  });

  it("sends at once when asked, remembering when, and sending again changes nothing", async () => {
    const { ready, batches, broadcasts, settings } = build(["member-0"], {
      sent: false,
    });
    const at = new Date("2026-12-12T09:30:00Z");
    expect(await ready.publish(at)).toEqual({
      year: 2026,
      opensOn: "2026-12-10",
      open: true,
      publishedAt: "2026-12-12T09:30:00.000Z",
      emailed: true,
    });
    expect(batches).toHaveLength(1);
    expect(broadcasts).toHaveLength(1);

    await ready.publish(new Date("2026-12-13T09:30:00Z"));
    expect(settings.get(wrappedPublishedKey(2026))).toBe(
      "2026-12-12T09:30:00.000Z",
    );
    expect(broadcasts).toHaveLength(1);
  });

  it("refuses to send before it opens, and remembers nothing", async () => {
    const { ready, settings } = build([], { sent: false });
    await expect(
      ready.publish(new Date("2026-12-05T09:00:00Z")),
    ).rejects.toMatchObject({ status: 409 });
    expect(settings.size).toBe(0);
  });

  it("says where this season's stands, or next December's between seasons", async () => {
    const { ready } = build([], { sent: false });
    expect(await ready.status(new Date("2026-12-02T09:00:00Z"))).toEqual({
      year: 2026,
      opensOn: "2026-12-10",
      open: false,
      publishedAt: null,
      emailed: false,
    });
    expect(await ready.status(new Date("2027-01-10T09:00:00Z"))).toMatchObject({
      year: 2026,
      open: true,
    });
    expect(await ready.status(new Date("2027-06-01T09:00:00Z"))).toMatchObject({
      year: 2027,
      opensOn: "2027-12-10",
      open: false,
    });
  });
});
