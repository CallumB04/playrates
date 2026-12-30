import { describe, expect, it, vi } from "vitest";
import { GameQuerySchema } from "@playrates/shared";
import type { Db } from "../../src/config/supabase.js";
import { createGamesRepository } from "../../src/modules/games/games.repository.js";

/**
 * A client over a catalogue of ids. `matched` is what the library's own
 * filter finds, in its sort order; `hits` is what search_games answers with.
 * Counted only when asked with head, as PostgREST does.
 */
const catalogue = (
  matched: number[],
  hits: { id: number; tier: number }[],
): Db => {
  const from = () => {
    let ids = matched;
    let window: [number, number] | null = null;
    let head = false;
    const answer = () => {
      if (head) return { data: null, error: null, count: ids.length };
      if (!window) return { data: ids.map((id) => ({ id })), error: null };
      const [first, last] = window;
      if (first > 0 && first >= ids.length) {
        return { data: null, error: { code: "PGRST103" }, count: null };
      }
      return {
        data: ids.slice(first, last + 1).map((id) => ({ id })),
        error: null,
      };
    };
    const builder: object = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === "then") {
            return (resolve: (value: unknown) => void) => resolve(answer());
          }
          return (...args: unknown[]) => {
            if (prop === "select") {
              head = !!(args[1] as { head?: boolean } | undefined)?.head;
            }
            if (prop === "in") {
              const wanted = args[1] as number[];
              const known = [
                ...new Set([...matched, ...hits.map((h) => h.id)]),
              ];
              ids = known.filter((id) => wanted.includes(id));
            }
            if (prop === "not" && args[1] === "in") {
              const out = (args[2] as string).slice(1, -1).split(",");
              ids = ids.filter((id) => !out.includes(String(id)));
            }
            if (prop === "range") window = args as [number, number];
            return builder;
          };
        },
      },
    );
    return builder;
  };
  const rpc = async () => ({ data: hits, error: null });
  return { from, rpc } as unknown as Db;
};

const range = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => from + i);

const page = async (db: Db, number: number, limit: number) => {
  const query = GameQuerySchema.parse({ search: "witch", sort: "logged" });
  const from = (number - 1) * limit;
  const { rows, total } = await createGamesRepository(db).list(
    query,
    from,
    from + limit - 1,
  );
  return { ids: rows.map((row) => row.id), total };
};

describe("games repository, a library search paged", () => {
  it("keeps page two on page one's wider list when few games match", async () => {
    // Three match outright; the search finds thirty near enough.
    const hits = range(1, 30).map((id) => ({ id, tier: id <= 3 ? 1 : 3 }));
    const db = catalogue([1, 2, 3], hits);

    expect(await page(db, 1, 24)).toEqual({ ids: range(1, 24), total: 30 });
    expect(await page(db, 2, 24)).toEqual({ ids: range(25, 6), total: 30 });
  });

  it("answers a page past the end with an empty one", async () => {
    const hits = range(1, 30).map((id) => ({ id, tier: 1 }));
    const db = catalogue(range(1, 30), hits);

    expect(await page(db, 4, 24)).toEqual({ ids: [], total: 30 });
  });

  it("puts a game called just that first, whatever the sort, and once", async () => {
    const hits = [
      { id: 28, tier: 0 },
      ...range(1, 9).map((id) => ({ id, tier: 1 })),
    ];
    const db = catalogue(range(1, 30), hits);

    const first = await page(db, 1, 24);
    const second = await page(db, 2, 24);
    expect(first.ids).toEqual([28, ...range(1, 23)]);
    expect(second.ids).toEqual([24, 25, 26, 27, 29, 30]);
    expect([first.total, second.total]).toEqual([30, 30]);
  });
});

interface Asked {
  rpc: string[];
  tables: { head: boolean; calls: [string, ...unknown[]][] }[];
}

/** A client that answers from what each query asked for. */
const scripted = (
  answer: (query: Asked["tables"][number]) => {
    data?: unknown;
    error?: unknown;
    count?: number;
  },
  rpc: (name: string, args: Record<string, unknown>) => unknown,
): { db: Db; asked: Asked } => {
  const asked: Asked = { rpc: [], tables: [] };
  const from = () => {
    const query: Asked["tables"][number] = { head: false, calls: [] };
    asked.tables.push(query);
    const builder: object = new Proxy(
      {},
      {
        get(_, prop) {
          if (prop === "then") {
            return (resolve: (value: unknown) => void) => {
              const ids = query.calls.find((c) => c[0] === "in");
              // The full rows, read by id once a page is known.
              const whole = String(query.calls[0]?.[1]).startsWith("*");
              resolve(
                whole
                  ? {
                      data: (ids?.[2] as number[]).map((id) => ({ id })),
                      error: null,
                    }
                  : { data: null, error: null, ...answer(query) },
              );
            };
          }
          return (...args: unknown[]) => {
            query.calls.push([String(prop), ...args]);
            if (prop === "select") {
              query.head = !!(args[1] as { head?: boolean } | undefined)?.head;
            }
            return builder;
          };
        },
      },
    );
    return builder;
  };
  return {
    asked,
    db: {
      from,
      rpc: async (name: string, args: Record<string, unknown>) => {
        asked.rpc.push(name);
        return { data: null, error: null, ...(rpc(name, args) as object) };
      },
    } as unknown as Db,
  };
};

const windowOf = (query: Asked["tables"][number]): [number, number] => {
  const [, first, last] = query.calls.find((c) => c[0] === "range")!;
  return [first as number, last as number];
};
const rows = (ids: number[]) => ({ data: ids.map((id) => ({ id })) });
const library = (db: Db, input: object, first = 0, last = 23) =>
  createGamesRepository(db).list(GameQuerySchema.parse(input), first, last);

describe("games repository, how many there are in all", () => {
  const full = (query: Asked["tables"][number]) => {
    const [first, last] = windowOf(query);
    return rows(range(first + 1, last - first + 1));
  };

  it("reads the kept total rather than counting", async () => {
    const { db, asked } = scripted(full, (_name, args) => {
      expect(args).toMatchObject({
        p_genres: ["puzzle"],
        p_window: "released",
        p_include_sexual: false,
      });
      return { data: [{ total: 900, stale: false }] };
    });
    const { total } = await library(db, { genre: "puzzle", sort: "released" });
    expect(total).toBe(900);
    expect(asked.rpc).toEqual(["catalogue_total"]);
    expect(asked.tables.some((q) => q.head)).toBe(false);
  });

  it("shows a total a day old, and has it counted again", async () => {
    const { db, asked } = scripted(full, (name) =>
      name === "catalogue_total"
        ? { data: [{ total: 900, stale: true }] }
        : { data: 905 },
    );
    expect((await library(db, {})).total).toBe(900);
    expect(asked.rpc).toEqual(["catalogue_total", "recount_catalogue_total"]);
  });

  it("counts a list nobody has asked for before", async () => {
    const { db } = scripted(full, (name) =>
      name === "catalogue_total" ? { data: [] } : { data: 77 },
    );
    expect((await library(db, {})).total).toBe(77);
  });

  it("shows the games when the total fails, with a page after this one", async () => {
    const { db } = scripted(full, () => ({ error: { code: "57014" } }));
    const page = await library(db, {});
    expect(page.rows).toHaveLength(24);
    expect(page.total).toBe(25);
  });

  it("doesn't wait for a slow count", async () => {
    vi.useFakeTimers();
    try {
      const { db } = scripted(full, () => ({}));
      db.rpc = (() => new Promise(() => {})) as unknown as Db["rpc"];
      const page = library(db, {});
      await vi.advanceTimersByTimeAsync(2000);
      expect((await page).total).toBe(25);
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts nothing for a page that comes back short", async () => {
    const { db, asked } = scripted(
      () => rows([1, 2, 3]),
      () => ({ data: 1 }),
    );
    expect((await library(db, { forTeens: "true" })).total).toBe(3);
    expect(asked.rpc).toEqual([]);
    expect(asked.tables.some((q) => q.head)).toBe(false);
  });

  it("counts a filtered list once for all its pages", async () => {
    const { db, asked } = scripted(
      (query) => (query.head ? { count: 500 } : full(query)),
      () => ({}),
    );
    const repo = createGamesRepository(db);
    const query = GameQuerySchema.parse({ releasedAfter: "2024-01-01" });
    expect((await repo.list(query, 0, 23)).total).toBe(500);
    expect((await repo.list({ ...query, page: 2 }, 24, 47)).total).toBe(500);
    expect(asked.tables.filter((q) => q.head)).toHaveLength(1);
  });

  it("counts every kind of plain list again", async () => {
    const kinds: unknown[] = [];
    const { db } = scripted(full, (_name, args) => {
      kinds.push(args.p_kind);
      return { data: 10 };
    });
    expect(await createGamesRepository(db).refreshTotals()).toBe(40);
    expect(kinds).toEqual(["all", "genre", "platform", "system"]);
  });
});

describe("games repository, by critics' score", () => {
  /* Ten games with a score, then as many as you like without. */
  const answer = (query: Asked["tables"][number]) => {
    if (query.head) return { count: 10 };
    const [first, last] = windowOf(query);
    const scored = query.calls.some((c) => c[0] === "not" && c[2] === "is");
    const all = scored ? range(1, 10) : range(101, 100);
    return rows(all.slice(first, last + 1));
  };
  const kept = () => ({ data: [{ total: 110, stale: false }] });

  it.each(["acclaimed", "critic"])(
    "reads only the games with a score while they last (%s)",
    async (sort) => {
      const { db, asked } = scripted(answer, kept);
      const page = await library(db, { sort }, 0, 7);
      expect(page.rows.map((r) => r.id)).toEqual(range(1, 8));
      expect(asked.tables).toHaveLength(2);
    },
  );

  it("carries on into the ones without, missing none and repeating none", async () => {
    const { db } = scripted(answer, kept);
    const seen: number[] = [];
    for (const first of [0, 8, 16, 24]) {
      const page = await library(db, { sort: "acclaimed" }, first, first + 7);
      seen.push(...page.rows.map((r) => r.id));
    }
    expect(seen).toEqual([...range(1, 10), ...range(101, 22)]);
  });
});

describe("games repository, a search that runs out of time", () => {
  const TIMED_OUT = { error: { code: "57014" } };
  const quick = { data: [{ id: 5, tier: 1 }] };

  it("answers with the quick matches", async () => {
    const { db } = scripted(
      () => ({}),
      (name) => (name === "search_games" ? TIMED_OUT : quick),
    );
    const found = await createGamesRepository(db).searchLocal("the", 8, false);
    expect(found.rows.map((r) => r.id)).toEqual([5]);
  });

  it("doesn't wait the whole time limit for the full ones", async () => {
    vi.useFakeTimers();
    try {
      const { db } = scripted(
        () => ({}),
        () => quick,
      );
      const answers = db.rpc.bind(db);
      db.rpc = ((name: string, args: object) =>
        name === "search_games"
          ? new Promise(() => {})
          : answers(name, args)) as unknown as Db["rpc"];
      const found = createGamesRepository(db).searchLocal("the", 8, false);
      await vi.advanceTimersByTimeAsync(5000);
      expect((await found).rows.map((r) => r.id)).toEqual([5]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("still fails for any other reason", async () => {
    const { db } = scripted(
      () => ({}),
      () => ({ error: { code: "42P01" } }),
    );
    await expect(
      createGamesRepository(db).searchLocal("the", 8, false),
    ).rejects.toMatchObject({ code: "42P01" });
  });

  it("shows the library what the search ranked when its own filter times out", async () => {
    const { db } = scripted(
      (query) =>
        query.calls.some((c) => c[0] === "or") ? TIMED_OUT : rows([5]),
      () => quick,
    );
    const page = await library(db, { search: "witch" });
    expect(page.rows.map((r) => r.id)).toEqual([5]);
  });

  it("lets no little-known game lead a sorted list by another name", async () => {
    const { db, asked } = scripted(
      () => rows(range(1, 24)),
      () => ({
        data: [
          { id: 7, tier: 1 },
          { id: 9, tier: 0 },
        ],
      }),
    );
    const page = await library(db, { search: "mario", sort: "title" });
    expect(page.rows[0]!.id).toBe(1);
    expect(asked.tables[0]!.calls.some((c) => c[0] === "in")).toBe(false);
  });
});
