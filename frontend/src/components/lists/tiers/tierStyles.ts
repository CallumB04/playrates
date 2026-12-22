import type { TierSlot } from "./tiers";

/** Each tier's plate, softened from the full hue so the covers lead, and
 *  the faint wash across its row. Written out whole so Tailwind finds
 *  every class. */
export const TIER_STYLE: Record<
    Exclude<TierSlot, "unplaced">,
    { plate: string; row: string; pick: string }
> = {
    s: {
        plate: "bg-tier-s/75",
        row: "bg-tier-s/[0.04]",
        pick: "bg-tier-s/75",
    },
    a: {
        plate: "bg-tier-a/75",
        row: "bg-tier-a/[0.04]",
        pick: "bg-tier-a/75",
    },
    b: {
        plate: "bg-tier-b/75",
        row: "bg-tier-b/[0.04]",
        pick: "bg-tier-b/75",
    },
    c: {
        plate: "bg-tier-c/75",
        row: "bg-tier-c/[0.04]",
        pick: "bg-tier-c/75",
    },
    d: {
        plate: "bg-tier-d/75",
        row: "bg-tier-d/[0.04]",
        pick: "bg-tier-d/75",
    },
    f: {
        plate: "bg-tier-f/75",
        row: "bg-tier-f/[0.04]",
        pick: "bg-tier-f/75",
    },
};

/** One size for every cover on the board, so the rows line up. */
export const COVER_WIDTH = "w-14 sm:w-[4.5rem] lg:w-20";
