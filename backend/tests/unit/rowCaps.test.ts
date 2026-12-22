import { describe, expect, it } from "vitest";
import type { Db } from "../../src/config/supabase.js";
import { createCommunityRepository } from "../../src/modules/community/community.repository.js";
import { createGameLogsRepository } from "../../src/modules/game-logs/gameLogs.repository.js";
import { createProgressRepository } from "../../src/modules/progress/progress.repository.js";

type Row = Record<string, unknown>;

/** One table behind PostgREST's cap of 1000 rows an answer. Filters other
 *  than `in` are taken as met. */
const capped = (table: Row[]) => {
  const idLists: unknown[][] = [];
  const from = () => {
    let rows = table;
    const query = {
      select: () => query,
      eq: () => query,
      gt: () => query,
      gte: () => query,
      lt: () => query,
      order: () => query,
      limit: (n: number) => {
        rows = rows.slice(0, n);
        return query;
      },
      in: (column: string, ids: unknown[]) => {
        idLists.push(ids);
        rows = rows.filter((r) => ids.includes(r[column]));
        return query;
      },
      range: (first: number, last: number) => {
        rows = rows.slice(first, last + 1);
        return query;
      },
      then: (done: (r: { data: Row[]; error: null }) => unknown) =>
        done({ data: rows.slice(0, 1000), error: null }),
    };
    return query;
  };
  return { db: { from } as unknown as Db, idLists };
};

const many = (n: number, row: (i: number) => Row = () => ({})) =>
  Array.from({ length: n }, (_, i) => ({ id: i + 1, ...row(i) }));

describe("reads that can outgrow one answer", () => {
  it("shows a thread's messages past the thousandth", async () => {
    const { db } = capped(many(1200));
    const messages = await createCommunityRepository(db).listMessages(1);
    expect(messages).toHaveLength(1200);
  });

  it("counts every XP event, and reads every unseen one", async () => {
    const { db } = capped(many(2300, () => ({ source: "log", xp: 5 })));
    const repo = createProgressRepository(db);
    expect(await repo.countSources("u", "a", "b")).toEqual({ log: 2300 });
    expect((await repo.unseenXp("u", 0)).at(-1)!.id).toBe(2300);
  });

  it("asks for a long wishlist's logs in slices, and keeps them in order", async () => {
    // Newest first in the table, so each slice has to be merged.
    const { db, idLists } = capped(
      many(450, (i) => ({
        game_id: i,
        created_at: new Date(Date.UTC(2026, 0, 1) - i * 1000).toISOString(),
      })),
    );
    const logs = await createGameLogsRepository(db).listByUserAndGames(
      "u",
      Array.from({ length: 450 }, (_, i) => i),
    );
    expect(idLists.map((ids) => ids.length)).toEqual([200, 200, 50]);
    expect(logs.map((l) => l.game_id)).toEqual(
      Array.from({ length: 450 }, (_, i) => 449 - i),
    );
  });
});
