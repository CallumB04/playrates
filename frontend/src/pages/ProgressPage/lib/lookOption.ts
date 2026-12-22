import type { ShopEntry } from "@playrates/shared";

/** A frame, font, colour or theme: open to all, reached by level, or sold. */
export interface LookOption {
    label: string;
    level?: number;
    item?: string;
}

/** Its entry in the shop, if it's sold there and the shop has loaded. */
export const saleOf = (
    option: LookOption,
    items: ShopEntry[] | undefined
): ShopEntry | undefined =>
    option.item ? items?.find((i) => i.item === option.item) : undefined;

/** What stands between you and it, for the tile to say. A lock can't be
 *  pressed; a price opens the shop. */
export const lockAndPrice = (
    option: LookOption,
    unlocked: boolean,
    sale: ShopEntry | undefined
): { lock?: string; price?: number } => ({
    lock:
        option.level !== undefined && !unlocked
            ? `Level ${option.level}`
            : undefined,
    price: unlocked ? undefined : sale?.price,
});
