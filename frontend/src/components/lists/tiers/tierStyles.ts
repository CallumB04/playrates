import type { TierSlot } from "./tiers";

/** Each tier's plate and the wash across its row. Written out whole so
 *  Tailwind finds every class. */
export const TIER_STYLE: Record<
    Exclude<TierSlot, "unplaced">,
    { plate: string; row: string; pick: string }
> = {
    s: { plate: "bg-tier-s", row: "bg-tier-s/[0.07]", pick: "bg-tier-s" },
    a: { plate: "bg-tier-a", row: "bg-tier-a/[0.07]", pick: "bg-tier-a" },
    b: { plate: "bg-tier-b", row: "bg-tier-b/[0.07]", pick: "bg-tier-b" },
    c: { plate: "bg-tier-c", row: "bg-tier-c/[0.07]", pick: "bg-tier-c" },
    d: { plate: "bg-tier-d", row: "bg-tier-d/[0.07]", pick: "bg-tier-d" },
    f: { plate: "bg-tier-f", row: "bg-tier-f/[0.07]", pick: "bg-tier-f" },
};

/** One size for every cover on the board, so the rows line up. */
export const COVER_WIDTH = "w-14 sm:w-[4.5rem] lg:w-20";
