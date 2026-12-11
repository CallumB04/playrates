import { describe, expect, it } from "vitest";
import { holdOrder } from "./holdOrder";

const id = (g: { id: number }) => g.id;

describe("holdOrder", () => {
    it("keeps each item where it was, with its new data", () => {
        const held = [
            { id: 1, v: "a" },
            { id: 2, v: "b" },
        ];
        const fresh = [
            { id: 2, v: "B" },
            { id: 1, v: "A" },
        ];
        expect(holdOrder(held, fresh, id)).toEqual([
            { id: 1, v: "A" },
            { id: 2, v: "B" },
        ]);
    });

    it("keeps one that has dropped out of the results, as it was", () => {
        const held = [{ id: 1 }, { id: 2 }, { id: 3 }];
        expect(holdOrder(held, [{ id: 1 }, { id: 3 }], id)).toEqual(held);
    });

    it("adds what's new at the end", () => {
        expect(holdOrder([{ id: 1 }], [{ id: 4 }, { id: 1 }], id)).toEqual([
            { id: 1 },
            { id: 4 },
        ]);
    });
});
