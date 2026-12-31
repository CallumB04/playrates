import { describe, expect, it } from "vitest";
import { gather, runCount } from "./gather";

const item = (id: number, kind: string, at: string) => ({ id, kind, at });
const run = (items: ReturnType<typeof item>[], hasMore = false) =>
    gather(
        items,
        (i) => i.at,
        (i) => i.kind,
        hasMore
    );

describe("gather", () => {
    const items = [
        item(5, "a", "2026-06-02T12:00:00Z"),
        item(4, "b", "2026-06-02T11:00:00Z"),
        item(3, "a", "2026-06-02T10:00:00Z"),
        item(2, "a", "2026-06-01T12:00:00Z"),
        item(1, "a", "2026-06-01T11:00:00Z"),
    ];

    it("brings repeats in a day together, where the newest of them was", () => {
        expect(run(items).map((r) => r.items.map((i) => i.id))).toEqual([
            [5, 3],
            [4],
            [2, 1],
        ]);
    });

    it("says when a run may go on past what's loaded", () => {
        expect(run(items, true).map(runCount)).toEqual(["2", "1", "2+"]);
        expect(run([], true)).toEqual([]);
    });

    it("gives a run that always loads whole its exact count", () => {
        const runs = gather(
            items,
            (i) => i.at,
            (i) => i.kind,
            true,
            (i) => i.kind === "a"
        );
        expect(runs.map(runCount)).toEqual(["2", "1", "2"]);
    });
});
