import { describe, expect, it } from "vitest";
import {
  BADGES,
  badgeDef,
  badgeTokens,
  badgeXp,
  levelFor,
  periodsFor,
  type Period,
  dealQuests,
  NO_FACTS,
  OLD_QUESTS,
  questCount,
  questsOf,
  streakXp,
  swapQuest,
  xpForLevel,
  type BadgeDef,
  type QuestDef,
  type TaskFacts,
} from "@playrates/shared";
import {
  frameUnlocked,
  shiftWeek,
  streakOf,
  themeUnlocked,
  startOfLocalDay,
} from "../../src/modules/progress/progress.logic.js";

describe("levelFor", () => {
  it("starts at 1 and climbs by the curve", () => {
    expect(levelFor(0)).toMatchObject({ level: 1, floor: 0, next: 100 });
    expect(levelFor(99).level).toBe(1);
    expect(levelFor(100).level).toBe(2);
    expect(levelFor(xpForLevel(10)).level).toBe(10);
    expect(levelFor(xpForLevel(10) - 1).level).toBe(9);
    expect(xpForLevel(10)).toBe(2700);
  });

  it("stops at 100", () => {
    expect(levelFor(10_000_000)).toMatchObject({
      level: 100,
      next: null,
      progress: 1,
    });
  });

  it("says how far through a level", () => {
    expect(levelFor(150).progress).toBeCloseTo(50 / 150);
  });
});

describe("the badges", () => {
  it("have unique keys and thresholds that rise metal by metal", () => {
    const all = BADGES as readonly BadgeDef[];
    expect(new Set(all.map((b) => b.key)).size).toBe(all.length);
    for (const b of all) {
      const at = b.tiers.map((t) => t.at);
      expect([...at].sort((x, y) => x - y)).toEqual(at);
      const metals = b.tiers.map((t) => t.metal);
      expect([...metals].sort()).toEqual(metals);
    }
  });
});

const EVERYONE = Array.from({ length: 40 }, (_, i) => `member-${i}`);
const keysOf = (quests: readonly QuestDef[]) => quests.map((q) => q.key);
/** Someone with something for every task. */
const SETTLED: TaskFacts = {
  unrated: 5,
  rated: 40,
  unsaid: 5,
  playing: 2,
  mastered: true,
  shared: true,
  friends: 2,
  newcomer: false,
};

describe("dealQuests", () => {
  const { week, month } = periodsFor(new Date("2026-10-29T12:00:00Z"), "UTC");
  const facts = NO_FACTS;

  it("gives 3 a week and 3 a month, each from its own pool, all different", () => {
    for (const facts of [NO_FACTS, SETTLED, { ...NO_FACTS, newcomer: true }]) {
      for (const period of [week, month]) {
        const dealt = dealQuests("user-1", period, { facts });
        expect(new Set(keysOf(dealt)).size).toBe(3);
        expect(dealt.every((q) => q.period === period.kind)).toBe(true);
      }
    }
  });

  it("differs between people", () => {
    const sets = EVERYONE.map((u) =>
      keysOf(dealQuests(u, week, { facts })).join(),
    );
    expect(new Set(sets).size).toBeGreaterThan(1);
  });

  it("leans towards what a member has been doing", () => {
    const share = (habits: Record<string, number>) =>
      EVERYONE.filter((u) =>
        keysOf(dealQuests(u, week, { habits, facts })).includes("w_listed1"),
      ).length / EVERYONE.length;
    expect(share({ list_add: 30 })).toBeGreaterThan(share({ log: 30 }));
  });

  it("puts something they do first, then something they don't", () => {
    const habits = { log: 5, rate: 5, list_add: 2, review_short: 1 };
    for (const u of EVERYONE) {
      const dealt = dealQuests(u, week, { habits, facts: SETTLED });
      expect(questCount(dealt[0]!, habits)).toBeGreaterThan(0);
      expect(questCount(dealt[1]!, habits)).toBe(0);
    }
  });

  it("gives a newcomer's week three easy tasks, each trying something new", () => {
    const tried = { log: 9, rate: 6, shelve: 4 };
    const newcomer = { ...SETTLED, newcomer: true };
    for (const u of EVERYONE)
      for (const q of dealQuests(u, week, { habits: tried, facts: newcomer })) {
        expect(q.harder ?? false).toBe(false);
        expect(questCount(q, tried)).toBe(0);
      }
  });

  it("deals one harder task in each three, once they've settled in", () => {
    for (const facts of [NO_FACTS, SETTLED])
      for (const period of [week, month])
        for (const u of EVERYONE)
          expect(
            dealQuests(u, period, { facts }).map((q) => q.harder ?? false),
          ).toEqual([false, false, true]);
  });

  it("never puts two together that count the same thing", () => {
    for (const facts of [NO_FACTS, SETTLED])
      for (const period of [week, month])
        for (const u of EVERYONE) {
          const sources = dealQuests(u, period, { facts }).flatMap(
            (q) => q.sources,
          );
          expect(new Set(sources).size).toBe(sources.length);
        }
  });

  it("deals none of the set before", () => {
    for (const facts of [NO_FACTS, SETTLED])
      for (const u of EVERYONE) {
        const last = keysOf(dealQuests(u, week, { facts }));
        const next = dealQuests(
          u,
          periodsFor(new Date("2026-11-05T12:00:00Z"), "UTC").week,
          { facts, last },
        );
        for (const key of keysOf(next)) expect(last).not.toContain(key);
      }
  });

  const everDealt = (period: Period, facts: TaskFacts) =>
    new Set(EVERYONE.flatMap((u) => keysOf(dealQuests(u, period, { facts }))));

  it("asks for a rating only with a game to rate", () => {
    expect(everDealt(week, SETTLED)).toContain("w_rate1");
    expect(everDealt(week, { ...SETTLED, unrated: 0 })).not.toContain(
      "w_rate1",
    );
    // Two to rate, or the month's can't be done.
    expect(everDealt(month, SETTLED)).toContain("m_rate2");
    expect(everDealt(month, { ...SETTLED, unrated: 1 })).not.toContain(
      "m_rate2",
    );
  });

  it("asks someone who has never rated to do that first", () => {
    for (const u of EVERYONE)
      expect(
        dealQuests(u, week, { facts: { ...NO_FACTS, unrated: 1 } })[0]?.key,
      ).toBe("w_rate1");
  });

  it("asks how it went only with 2 games that don't say", () => {
    expect(everDealt(week, SETTLED)).toContain("w_ending2");
    expect(everDealt(week, { ...SETTLED, unsaid: 1 })).not.toContain(
      "w_ending2",
    );
  });

  it("asks to finish, master or be reacted to only where that could happen", () => {
    const all = everDealt(month, SETTLED);
    for (const key of ["m_finish1", "m_master1", "m_upvotes3"])
      expect(all).toContain(key);
    const none = everDealt(month, NO_FACTS);
    for (const key of ["m_finish1", "m_master1", "m_upvotes3"])
      expect(none).not.toContain(key);
  });

  it("asks someone with several friends to make another less often", () => {
    const share = (friends: number) =>
      EVERYONE.filter((u) =>
        keysOf(
          dealQuests(u, month, { facts: { ...SETTLED, friends } }),
        ).includes("m_friend"),
      ).length;
    expect(share(12)).toBeLessThan(share(0));
  });

  it("asks a newcomer for more of the games they've played", () => {
    const fresh = everDealt(month, { ...NO_FACTS, newcomer: true });
    expect(fresh).toContain("m_play8");
    expect(fresh).not.toContain("m_play2");
    expect(everDealt(month, NO_FACTS)).not.toContain("m_play8");
  });

  it("deals the old tasks to a period that began with them", () => {
    const old = OLD_QUESTS.map((q) => q.key);
    for (const q of dealQuests("user-1", week, { facts: null }))
      expect(old).toContain(q.key);
  });
});

describe("questsOf", () => {
  it("reads a kept deal back, old tasks included", () => {
    expect(keysOf(questsOf(["w_rate1", "w_rate3"]))).toEqual([
      "w_rate1",
      "w_rate3",
    ]);
  });

  it("puts a swap in its slot, and passes over one it can't place", () => {
    const kept = ["w_log1", "w_shelve1", "w_share1"];
    expect(keysOf(questsOf(kept, [{ slot: 1, quest: "w_listed1" }]))).toEqual([
      "w_log1",
      "w_listed1",
      "w_share1",
    ]);
    expect(keysOf(questsOf(kept, [{ slot: 1, quest: "gone" }]))).toEqual(kept);
    expect(keysOf(questsOf(kept, [{ slot: 1, quest: "w_log1" }]))).toEqual(
      kept,
    );
  });
});

describe("swapQuest", () => {
  const { week } = periodsFor(new Date("2026-10-29T12:00:00Z"), "UTC");
  const facts = NO_FACTS;

  it("never deals a task already in the set, or one that doesn't suit", () => {
    for (const u of EVERYONE) {
      const dealt = dealQuests(u, week, { facts });
      for (const slot of [0, 1, 2]) {
        const next = swapQuest(u, week, dealt, slot, { facts })!;
        expect(keysOf(dealt)).not.toContain(next.key);
        expect(["w_rate1", "w_ending2"]).not.toContain(next.key);
      }
    }
  });

  it("passes over a task that would be done as it arrives", () => {
    const dealt = questsOf(["w_log1", "w_shelve1", "w_share1"]);
    const counts = { rate: 9, ending: 9, start: 9 };
    for (const u of EVERYONE) {
      const next = swapQuest(u, week, dealt, 0, { counts, facts: SETTLED })!;
      expect(questCount(next, counts)).toBe(0);
    }
  });

  it("passes over one the rest of the set would do on its way", () => {
    const dealt = questsOf(["w_log1", "w_shelve1", "w_share1"]);
    for (const u of EVERYONE)
      expect(
        swapQuest(u, week, dealt, 0, { facts: SETTLED })!.sources,
      ).not.toContain("reply");
  });

  it("swaps an old set's task for another old one", () => {
    const dealt = dealQuests("a", week, { facts: null });
    const next = swapQuest("a", week, dealt, 1, { facts: null })!;
    expect(OLD_QUESTS).toContain(next);
  });
});

describe("rewards", () => {
  it("pays nothing for a cosmetic badge", () => {
    const founding = badgeDef("founding_member")!;
    expect(badgeXp(founding, 4)).toBe(0);
    expect(badgeTokens(founding, 4)).toBe(0);
    expect(badgeXp(badgeDef("collector")!, 4)).toBe(200);
  });

  it("grows a streak week's XP up to its ceiling", () => {
    expect(streakXp(1)).toBe(22);
    expect(streakXp(10)).toBe(40);
    expect(streakXp(40)).toBe(50);
  });
});

describe("periodsFor", () => {
  it("starts the week on Monday in the member's zone", () => {
    // Sunday evening in New York is already Monday in UTC.
    const { week } = periodsFor(
      new Date("2026-11-02T03:00:00Z"),
      "America/New_York",
    );
    expect(week.start).toBe("2026-10-26T04:00:00.000Z");
    expect(week.key).toBe("w2026-44");
  });

  it("starts the month at local midnight", () => {
    const { month } = periodsFor(
      new Date("2026-10-15T00:00:00Z"),
      "Europe/London",
    );
    expect(month).toMatchObject({
      key: "m2026-10",
      start: "2026-09-30T23:00:00.000Z",
      end: "2026-11-01T00:00:00.000Z",
    });
  });
});

describe("streakOf", () => {
  const current = "2026-10-26";
  const back = (n: number) => shiftWeek(current, -n);

  it("counts weeks in a row, this one once it has something", () => {
    expect(
      streakOf({
        weeks: [current, back(1), back(2)],
        used: [],
        current,
        spare: 0,
      }),
    ).toMatchObject({ weeks: 3, thisWeek: true });
    expect(
      streakOf({ weeks: [back(1), back(2)], used: [], current, spare: 0 }),
    ).toMatchObject({ weeks: 2, thisWeek: false });
  });

  it("bridges one missed week a month with the free shield", () => {
    const result = streakOf({
      weeks: [current, back(2), back(3)],
      used: [],
      current,
      spare: 0,
    });
    expect(result.weeks).toBe(3);
  });

  it("ends at a second miss in the same month without a bought shield", () => {
    // 5 and 12 Oct are both missed, the same month.
    const result = streakOf({
      weeks: ["2026-10-26", "2026-10-19", "2026-09-28"],
      used: [],
      current,
      spare: 0,
    });
    expect(result.weeks).toBe(2);
  });

  it("spends a bought shield on last week only, when it would end there", () => {
    // 26 Oct and 12 Oct both missed, one free shield for October: the
    // bought one takes last week, the free one the week before.
    const result = streakOf({
      weeks: ["2026-10-19", "2026-10-05"],
      used: [],
      current: "2026-11-02",
      spare: 1,
    });
    expect(result).toMatchObject({ weeks: 2, spend: "2026-10-26" });
    expect(
      streakOf({
        weeks: ["2026-10-19", "2026-10-05"],
        used: [],
        current: "2026-11-02",
        spare: 0,
      }).weeks,
    ).toBe(1);
  });

  it("names the missed weeks its shields are covering, not one it broke at", () => {
    const result = streakOf({
      weeks: [current, back(2), back(3)],
      used: [],
      current,
      spare: 0,
    });
    expect(result.shielded).toEqual([back(1)]);
    // Only a trail-off beyond the last active week: nothing to cover.
    expect(
      streakOf({ weeks: [current], used: [], current, spare: 0 }).shielded,
    ).toEqual([]);
  });

  it("keeps the longest run as the best", () => {
    const result = streakOf({
      weeks: [current, back(10), back(11), back(12), back(13)],
      used: [],
      current,
      spare: 0,
    });
    expect(result).toMatchObject({ weeks: 1, best: 4 });
  });
});

describe("unlocks", () => {
  const owned = {
    level: 22,
    items: { frame_neon: 1 },
    gold: new Set(["streaker"]),
  };

  it("opens level frames by level and bought ones by owning them", () => {
    expect(frameUnlocked("gold", owned)).toBe(true);
    expect(frameUnlocked("emerald", owned)).toBe(false);
    expect(frameUnlocked("neon", owned)).toBe(true);
    expect(frameUnlocked("flame", owned)).toBe(false);
  });

  it("opens a theme by level, purchase, or its badge at gold", () => {
    expect(themeUnlocked("gold", owned)).toBe(true);
    expect(themeUnlocked("holo", owned)).toBe(false);
    expect(themeUnlocked("night", owned)).toBe(true);
    expect(themeUnlocked("retro", owned)).toBe(false);
  });
});

describe("startOfLocalDay", () => {
  it("is midnight where the member lives", () => {
    expect(startOfLocalDay("2026-12-13", "UTC")).toBe(
      "2026-12-13T00:00:00.000Z",
    );
    expect(startOfLocalDay("2026-12-13", "Asia/Tokyo")).toBe(
      "2026-12-12T15:00:00.000Z",
    );
    expect(startOfLocalDay("2026-12-13", "America/New_York")).toBe(
      "2026-12-13T05:00:00.000Z",
    );
  });

  it("holds across the clocks changing", () => {
    // The morning after London goes to summer time, and the one after
    // it comes back.
    expect(startOfLocalDay("2026-03-30", "Europe/London")).toBe(
      "2026-03-29T23:00:00.000Z",
    );
    expect(startOfLocalDay("2026-10-26", "Europe/London")).toBe(
      "2026-10-26T00:00:00.000Z",
    );
  });
});
