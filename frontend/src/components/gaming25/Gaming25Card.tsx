import type { CSSProperties, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Crown, Heart, Plus } from "lucide-react";
import {
    GAMING_25_CENTRE,
    GAMING_25_SIZE,
    gaming25Label,
    type Gaming25,
    type Gaming25Pick,
} from "@playrates/shared";
import ArtBackdrop from "../game/ArtBackdrop";
import GameCover from "../game/GameCover";
import { cardClass } from "../ui/cardClass";
import { formatCount } from "../../lib/format";
import { gaming25Path } from "../../lib/profilePaths";
import { cn } from "../../lib/cn";

const CARD = cardClass(
    "group relative isolate flex flex-col gap-4 overflow-hidden p-4 lift " +
        "hover:-translate-y-px hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-6",
    { padding: "none" }
);

const GAP = 6;

/** A cover as tall as its share of the row, by how many stand on each
 *  other in its column. */
const heightOf = (stacked: number): CSSProperties => ({
    height: `calc((var(--row) - ${(stacked - 1) * GAP}px) / ${stacked})`,
});

const Cell = ({
    pick,
    stacked,
    children,
}: {
    pick: Gaming25Pick | undefined;
    stacked: number;
    children?: ReactNode;
}) => (
    <span
        className="relative block aspect-3/4 shrink-0"
        style={heightOf(stacked)}
    >
        {pick ? (
            <GameCover
                coverUrl={pick.game.coverUrl}
                title=""
                sizes={
                    stacked === 1 ? "190px" : stacked === 2 ? "90px" : "64px"
                }
                className={cn(
                    "size-full shadow-cover",
                    stacked === 1 ? "rounded-md" : "rounded-xs"
                )}
            />
        ) : (
            <span
                className={cn(
                    // Out of the flow, or its words widen the cell.
                    "absolute inset-0 grid place-items-center bg-content/7 p-1.5 text-center text-label-sm text-balance text-content-secondary",
                    stacked === 1
                        ? "rounded-md border border-dashed border-strong"
                        : "rounded-xs"
                )}
            >
                {children}
            </span>
        )}
    </span>
);

/** The favourite, crowned, the height of the whole row. */
const Favourite = ({
    pick,
    isOwner,
}: {
    pick: Gaming25Pick | undefined;
    isOwner: boolean;
}) => (
    <span className="relative shrink-0">
        <Cell pick={pick} stacked={1}>
            {isOwner && (
                <span className="flex flex-col items-center gap-2 text-body-sm">
                    <Plus size={26} />
                    {gaming25Label(GAMING_25_CENTRE)}
                </span>
            )}
        </Cell>
        {pick && (
            <span className="absolute -top-2 -left-2 grid size-8 place-items-center rounded-sm bg-medal-gold text-surface-raised shadow-solid">
                <Crown size={17} strokeWidth={2.5} />
            </span>
        )}
    </span>
);

/** The rest, in columns whose covers step down in size: `columns` says how
 *  many stand in each. */
const Columns = ({
    picks,
    asks,
    columns,
}: {
    picks: (Gaming25Pick | undefined)[];
    asks: readonly string[];
    columns: readonly number[];
}) =>
    columns.map((stacked, column) => {
        const from = columns.slice(0, column).reduce((sum, n) => sum + n, 0);
        return (
            <span key={column} className="flex shrink-0 flex-col gap-1.5">
                {Array.from({ length: stacked }, (_, i) => (
                    <Cell key={i} pick={picks[from + i]} stacked={stacked}>
                        {asks[from + i]}
                    </Cell>
                ))}
            </span>
        );
    });

/* Four of the 25 it asks for, in the largest cells of one not begun: what
   it's about, without a sentence on it. */
const ASKS = (
    ["best_story", "hidden_gem", "comfort_game", "best_soundtrack"] as const
).map(gaming25Label);

const WIDE = [2, 2, 3, 3, 3, 3, 4, 4] as const;
const NARROW = [2, 2] as const;

/* The row's height that fills the card's width exactly. Covers are 3:4, so
   n on each other in a row H high with gaps G take 3/4 of (H - (n-1)G) / n
   across; those and the gaps between the columns come to the width. */
const rowFor = (columns: readonly number[]): string => {
    const all = [1, ...columns];
    const perRow = all.reduce((sum, n) => sum + 0.75 / n, 0);
    const gaps =
        (all.length - 1) * GAP -
        all.reduce((sum, n) => sum + (0.75 * (n - 1) * GAP) / n, 0);
    return `calc((100cqw - ${gaps}px) / ${perRow})`;
};

/**
 * All 25 in one go, read from the left: the favourite as tall as the row,
 * then columns of two, three and four, each smaller than the last. A phone
 * takes the first five large and a row of the next under them.
 */
const Mosaic = ({
    favourite,
    others,
    isOwner,
}: {
    favourite: Gaming25Pick | undefined;
    others: Gaming25Pick[];
    isOwner: boolean;
}) => {
    const asks = isOwner && !favourite && others.length === 0 ? ASKS : [];
    return (
        <span aria-hidden className="@container block">
            <span
                className="flex gap-1.5 @max-[34rem]:hidden"
                style={{ "--row": rowFor(WIDE) } as CSSProperties}
            >
                <Favourite pick={favourite} isOwner={isOwner} />
                <Columns picks={others} asks={asks} columns={WIDE} />
            </span>
            <span className="flex flex-col gap-1.5 @min-[34rem]:hidden">
                <span
                    className="flex gap-1.5"
                    style={{ "--row": rowFor(NARROW) } as CSSProperties}
                >
                    <Favourite pick={favourite} isOwner={isOwner} />
                    <Columns picks={others} asks={asks} columns={NARROW} />
                </span>
                <span className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: 6 }, (_, i) => {
                        const pick = others[4 + i];
                        return pick ? (
                            <GameCover
                                key={i}
                                coverUrl={pick.game.coverUrl}
                                title=""
                                sizes="50px"
                                className="aspect-3/4 w-full rounded-xs shadow-cover"
                            />
                        ) : (
                            <span
                                key={i}
                                className="aspect-3/4 w-full rounded-xs bg-content/7"
                            />
                        );
                    })}
                </span>
            </span>
        </span>
    );
};

/**
 * Someone's Gaming 25 on their profile, the whole of it the way into the
 * grid. Their own, not yet begun, is an invitation; a visitor sees nothing
 * of one that hasn't been.
 */
const Gaming25Card = ({
    username,
    isOwner,
    grid,
}: {
    username: string;
    isOwner: boolean;
    grid: Gaming25 | undefined;
}) => {
    const picks = grid?.picks ?? [];
    const none = picks.length === 0;
    if (none && !isOwner) return null;

    const favourite = picks.find((p) => p.category === GAMING_25_CENTRE);
    const others = picks.filter((p) => p !== favourite);

    return (
        <Link
            to={gaming25Path(username)}
            aria-label={
                none ? "Make your Gaming 25" : `${username}’s Gaming 25`
            }
            className={CARD}
        >
            <ArtBackdrop
                url={
                    favourite?.game.artworkUrl ??
                    (favourite ?? others[0])?.game.coverUrl
                }
                fade="down"
            />
            <span className="flex items-center gap-4">
                <span className="flex min-w-0 flex-1 items-center gap-2 font-display text-section text-content">
                    {none ? "Make your Gaming 25" : "Gaming 25"}
                    <ArrowRight
                        size={18}
                        aria-hidden
                        className="shrink-0 text-brand-text transition-transform group-hover:translate-x-0.5"
                    />
                </span>
                {!none && (
                    <span className="flex shrink-0 items-center gap-4 text-body-sm text-content-secondary tabular-nums">
                        {picks.length < GAMING_25_SIZE && (
                            <span>
                                {picks.length} of {GAMING_25_SIZE}
                            </span>
                        )}
                        {!!grid?.loveCount && (
                            <span className="inline-flex items-center gap-1.5">
                                <Heart
                                    size={15}
                                    aria-hidden
                                    className="fill-love text-love"
                                />
                                {formatCount(grid.loveCount)}
                            </span>
                        )}
                    </span>
                )}
            </span>
            <Mosaic favourite={favourite} others={others} isOwner={isOwner} />
        </Link>
    );
};

export default Gaming25Card;
