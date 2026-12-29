import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { Crown, Heart } from "lucide-react";
import {
    GAMING_25_CENTRE,
    GAMING_25_SIZE,
    type Gaming25,
    type Gaming25Pick,
} from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import { formatCount } from "../../../lib/format";
import { gaming25Path } from "../../../lib/profilePaths";
import { cn } from "../../../lib/cn";
import Section, { SeeAll } from "./Section";

const GAP = 6;

/** A cover as tall as its share of the row, by how many stand on each
 *  other in its column. */
const heightOf = (stacked: number): CSSProperties => ({
    height: `calc((var(--row) - ${(stacked - 1) * GAP}px) / ${stacked})`,
});

const Cell = ({
    pick,
    stacked,
}: {
    pick: Gaming25Pick | undefined;
    stacked: number;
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
                    "absolute inset-0 bg-content/7",
                    stacked === 1 ? "rounded-md" : "rounded-xs"
                )}
            />
        )}
    </span>
);

/** The favourite, crowned, the height of the whole row. */
const Favourite = ({ pick }: { pick: Gaming25Pick | undefined }) => (
    <span className="relative shrink-0">
        <Cell pick={pick} stacked={1} />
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
    columns,
}: {
    picks: (Gaming25Pick | undefined)[];
    columns: readonly number[];
}) =>
    columns.map((stacked, column) => {
        const from = columns.slice(0, column).reduce((sum, n) => sum + n, 0);
        return (
            <span key={column} className="flex shrink-0 flex-col gap-1.5">
                {Array.from({ length: stacked }, (_, i) => (
                    <Cell key={i} pick={picks[from + i]} stacked={stacked} />
                ))}
            </span>
        );
    });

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
}: {
    favourite: Gaming25Pick | undefined;
    others: Gaming25Pick[];
}) => {
    return (
        <span aria-hidden className="@container block">
            <span
                className="flex gap-1.5 @max-[34rem]:hidden"
                style={{ "--row": rowFor(WIDE) } as CSSProperties}
            >
                <Favourite pick={favourite} />
                <Columns picks={others} columns={WIDE} />
            </span>
            <span className="flex flex-col gap-1.5 @min-[34rem]:hidden">
                <span
                    className="flex gap-1.5"
                    style={{ "--row": rowFor(NARROW) } as CSSProperties}
                >
                    <Favourite pick={favourite} />
                    <Columns picks={others} columns={NARROW} />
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

/** Someone's Gaming 25 on their profile, the whole of it the way into the
 *  grid. Nothing until there's a pick in it: Gaming25Prompt asks its owner. */
const Gaming25Card = ({
    username,
    grid,
}: {
    username: string;
    grid: Gaming25 | undefined;
}) => {
    const picks = grid?.picks ?? [];
    if (picks.length === 0) return null;

    const favourite = picks.find((p) => p.category === GAMING_25_CENTRE);
    const others = picks.filter((p) => p !== favourite);
    const to = gaming25Path(username);

    return (
        <Section
            title="Gaming 25"
            trailing={
                <>
                    {!!grid?.loveCount && (
                        <span className="inline-flex items-center gap-1.5 px-2 text-body-sm text-content-secondary tabular-nums">
                            <Heart
                                size={15}
                                aria-hidden
                                className="fill-love text-love"
                            />
                            {formatCount(grid.loveCount)}
                        </span>
                    )}
                    <SeeAll to={to} label={`${username}’s Gaming 25`}>
                        {picks.length < GAMING_25_SIZE
                            ? `${picks.length} of ${GAMING_25_SIZE}`
                            : `All ${GAMING_25_SIZE}`}
                    </SeeAll>
                </>
            }
        >
            {/* The same way in as the one above it, for a pointer. */}
            <Link
                to={to}
                aria-hidden
                tabIndex={-1}
                className="block lift hover:-translate-y-px"
            >
                <Mosaic favourite={favourite} others={others} />
            </Link>
        </Section>
    );
};

export default Gaming25Card;
