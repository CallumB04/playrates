import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useHeldOrder } from "./useHeldOrder";

const id = (g: { id: number }) => g.id;

describe("useHeldOrder", () => {
    it("holds the order through a refetch, and takes the new one on a new filter", () => {
        const first = [{ id: 1 }, { id: 2 }, { id: 3 }];
        const { result, rerender } = renderHook(
            ({ items, key }) => useHeldOrder(items, id, key),
            { initialProps: { items: first, key: "all" } }
        );
        expect(result.current).toEqual(first);

        // Game 2 logged under "Hide logged", and the list refetched.
        rerender({ items: [{ id: 1 }, { id: 3 }, { id: 4 }], key: "all" });
        expect(result.current.map(id)).toEqual([1, 2, 3, 4]);

        const filtered = [{ id: 9 }];
        rerender({ items: filtered, key: "rpg" });
        expect(result.current).toEqual(filtered);
    });
});
