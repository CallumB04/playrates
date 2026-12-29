import { describe, expect, it } from "vitest";
import { GameQuerySchema } from "@playrates/shared";
import type { Db } from "../../src/config/supabase.js";
import { createGamesRepository } from "../../src/modules/games/games.repository.js";

/**
 * A client over a catalogue of ids. `matched` is what the library's own
 * filter finds, in its sort order; `hits` is what search_games answers with.
 * Paged as PostgREST pages: a page past the end is an error, not empty.
 */
const catalogue = (
  matched: number[],
  hits: { id: number; tier: number }[],
): Db => {
  const from = () => {
    let ids = matched;
    let window: [number, number] | null = null;
    const answer = () => {
      if (!window) return { data: ids.map((id) => ({ id })), error: null };
      const [first, last] = window;
      if (first > 0 && first >= ids.length) {
        return { data: null, error: { code: "PGRST103" }, count: null };
      }
      return {
        data: ids.slice(first, last + 1).map((id) => ({ id })),
        error: null,
        count: ids.length,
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
