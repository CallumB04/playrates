import { describe, expect, it } from "vitest";
import { periodsFor } from "@playrates/shared";
import { nudgesFor } from "../../src/modules/progress/progress.nudges.js";
import type { NudgeCandidate } from "../../src/modules/progress/progress.repository.js";

const member = (over: Partial<NudgeCandidate> = {}): NudgeCandidate => ({
  userId: "member-1",
  timezone: "Europe/London",
  weeks: ["2026-10-19", "2026-10-12", "2026-10-05"],
  shields: [],
  spare: 0,
  weekCounts: {},
  monthCounts: {},
  deals: {},
  swaps: [],
  ...over,
});

const FRIDAY = new Date("2026-10-30T12:00:00Z");
const THURSDAY = new Date("2026-10-29T12:00:00Z");

const kinds = (m: NudgeCandidate, now: Date) =>
  nudgesFor(m, now).map((d) => d.kind);

describe("the streak nudge", () => {
  it("comes from Friday for a streak with nothing yet this week", () => {
    expect(kinds(member(), THURSDAY)).toEqual([]);
    const [draft] = nudgesFor(member(), FRIDAY);
    expect(draft).toMatchObject({
      kind: "streak_at_risk",
      data: { weeks: 3, shield: true, endsAt: "2026-11-02T00:00:00.000Z" },
      dedupeKey: "streak_at_risk:w2026-44",
    });
  });

  it("follows the member's own week", () => {
    // Still Thursday in Los Angeles.
    expect(
      kinds(
        member({ timezone: "America/Los_Angeles" }),
        new Date("2026-10-30T05:00:00Z"),
      ),
    ).toEqual([]);
  });

  it("says nothing once the week has something in it, or without a streak", () => {
    expect(
      kinds(member({ weeks: ["2026-10-26", "2026-10-19"] }), FRIDAY),
    ).toEqual([]);
    expect(kinds(member({ weeks: [] }), FRIDAY)).toEqual([]);
  });

  it("says whether a shield would keep it", () => {
    // October's free shield went on 12 Oct, so an empty week now ends it.
    const spent = member({ weeks: ["2026-10-19", "2026-10-05", "2026-09-28"] });
    expect(nudgesFor(spent, FRIDAY)[0]?.data).toMatchObject({
      weeks: 3,
      shield: false,
    });
    // A bought one would cover it.
    expect(nudgesFor({ ...spent, spare: 1 }, FRIDAY)[0]?.data).toMatchObject({
      shield: true,
    });
  });
});

describe("the task nudge", () => {
  const busy = { weeks: ["2026-10-26", "2026-10-19"] };
  // The job runs at 17:00 UTC: Saturday is a day and a bit before the end.
  const RUN = new Date("2026-10-31T17:00:00Z");
  const { week, month } = periodsFor(RUN, "Europe/London");
  const deals = { [week.key]: ["w_log1", "w_ending2", "w_shelve1"] };

  it("says how many are done with a day of the week left", () => {
    expect(
      nudgesFor(member({ ...busy, deals, weekCounts: { shelve: 1 } }), RUN),
    ).toEqual([
      {
        userId: "member-1",
        kind: "tasks_ending",
        dedupeKey: "tasks_ending:w2026-44",
        data: { period: "week", done: 1, total: 3, endsAt: week.end },
      },
    ]);
  });

  it("does the same for the month, which ends the same weekend here", () => {
    const drafts = nudgesFor(
      member({ ...busy, deals: { [month.key]: ["m_post1", "m_review1"] } }),
      RUN,
    );
    expect(drafts.map((d) => [d.kind, d.data?.period])).toEqual([
      ["tasks_ending", "month"],
    ]);
  });

  it("counts a task swapped in rather than the one it replaced", () => {
    const [draft] = nudgesFor(
      member({
        ...busy,
        deals,
        swaps: [{ period: week.key, slot: 0, quest: "w_rate1" }],
        weekCounts: { rate: 1 },
      }),
      RUN,
    );
    expect(draft?.data).toMatchObject({ done: 1 });
  });

  it("first comes 12 to 36 hours before the end, wherever they are", () => {
    for (const timezone of [
      "Pacific/Kiritimati",
      "Asia/Tokyo",
      "Europe/London",
      "America/Los_Angeles",
      "Pacific/Pago_Pago",
    ]) {
      let first: number | null = null;
      for (let day = 26; day < 34 && first === null; day++) {
        const run = new Date(Date.UTC(2026, 9, day, 17));
        const { week } = periodsFor(run, timezone);
        if (week.key !== "w2026-44") continue;
        const told = nudgesFor(
          member({
            ...busy,
            timezone,
            deals: { [week.key]: ["w_log1", "w_ending2", "w_shelve1"] },
          }),
          run,
        );
        if (told.length > 0)
          first = (Date.parse(week.end) - run.getTime()) / 3600_000;
      }
      expect(first, timezone).toBeGreaterThan(11);
      expect(first, timezone).toBeLessThanOrEqual(36);
    }
  });

  it("waits until then", () => {
    expect(kinds(member({ ...busy, deals }), FRIDAY)).toEqual([]);
  });

  it("says nothing once they're all done, or to someone dealt none", () => {
    expect(
      kinds(
        member({
          ...busy,
          deals,
          weekCounts: { log: 1, ending: 2, shelve: 1 },
        }),
        RUN,
      ),
    ).toEqual([]);
    expect(kinds(member(busy), RUN)).toEqual([]);
  });
});
