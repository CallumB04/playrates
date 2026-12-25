import { describe, expect, it } from "vitest";
import type { ShopEntry } from "@playrates/shared";
import { lockAndPrice, saleOf } from "./lookOption";

const entry = { item: "frame:neon", price: 300 } as unknown as ShopEntry;
const sold = { label: "Neon", item: "frame:neon" };
const levelled = { label: "Gold", level: 10 };

describe("saleOf", () => {
    it("finds what's for sale, once the shop has loaded", () => {
        expect(saleOf(sold, [entry])).toBe(entry);
        expect(saleOf(sold, undefined)).toBeUndefined();
        expect(saleOf(levelled, [entry])).toBeUndefined();
    });
});

describe("lockAndPrice", () => {
    it("names the level that opens one you haven't reached", () => {
        expect(lockAndPrice(levelled, false, undefined)).toEqual({
            lock: "Level 10",
            price: undefined,
        });
    });

    it("prices one that's sold", () => {
        expect(lockAndPrice(sold, false, entry)).toEqual({
            lock: undefined,
            price: 300,
        });
    });

    it("asks nothing for one that's yours", () => {
        const yours = { lock: undefined, price: undefined };
        expect(lockAndPrice(levelled, true, undefined)).toEqual(yours);
        expect(lockAndPrice(sold, true, entry)).toEqual(yours);
    });
});
