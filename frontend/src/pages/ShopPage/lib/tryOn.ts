import type { ShopEntry, ShopGroup } from "@playrates/shared";

/** The four things a member wears, each tried on by itself. */
export const LOOK_GROUPS = ["frame", "theme", "font", "colour"] as const;
export type LookGroup = (typeof LOOK_GROUPS)[number];

export interface TryOn {
    /** What's tried on in each, by item. */
    on: Partial<Record<LookGroup, string>>;
    /** The one tapped last, which the button is about. */
    last: string | null;
}

export const NOTHING_ON: TryOn = { on: {}, last: null };

export const isLook = (group: ShopGroup): group is LookGroup =>
    (LOOK_GROUPS as readonly ShopGroup[]).includes(group);

/** Puts an item on, in place of the last of its kind. Tapped again it comes
 *  off, unless something else was tapped since: then it's its turn again. */
export const tap = (
    state: TryOn,
    { item, group }: Pick<ShopEntry, "item" | "group">
): TryOn => {
    if (!isLook(group)) return state;
    if (state.on[group] !== item || state.last !== item) {
        return { on: { ...state.on, [group]: item }, last: item };
    }
    return { on: { ...state.on, [group]: undefined }, last: null };
};
