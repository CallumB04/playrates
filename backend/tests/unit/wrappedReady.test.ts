import { describe, expect, it } from "vitest";
import {
  createWrappedReady,
  WRAPPED_READY_BATCH,
  wrappedBroadcastKey,
  wrappedReadyKey,
} from "../../src/modules/wrapped/wrapped.ready.js";
import { SAMPLE_SITE_YEAR } from "../helpers/emailSamples.js";
import type { NotificationDraft } from "../../src/modules/notifications/notifications.repository.js";

const build = (members: string[], { emailed = true } = {}) => {
  const asked: { year: number; since: string; minGames: number }[] = [];
  const batches: NotificationDraft[][] = [];
  const settings = new Map<string, unknown>();
  const broadcasts: unknown[] = [];
  const ready = createWrappedReady(
    {
      async readyMembers(year, since, minGames) {
        asked.push({ year, since, minGames });
        return members;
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
    },
    {
      async getSetting<T>(key: string) {
        return (settings.get(key) as T | undefined) ?? null;
      },
      async setSetting(key, value) {
        settings.set(key, value);
      },
    },
    {
      async broadcastNews(content) {
        broadcasts.push(content);
        return { emailed, broadcastId: null };
      },
    },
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
    expect(quiet.settings.size).toBe(0);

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
});
