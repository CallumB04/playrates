import { Link } from "react-router-dom";
import { ArrowRight, Plus } from "lucide-react";
import type { ShelfEntry } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import Skeleton from "../../../components/ui/Skeleton";
import { STATUS_PRESENTATION } from "../../../constants/gameStatus";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { shelfPath } from "../../../lib/profilePaths";
import { YEAR_LOGS } from "../lib/yearLogs";

/** The shelves not already at the top of the page. */
const SHELVES = ["played", "backlog", "wishlist"] as const;
type Shelf = (typeof SHELVES)[number];

/** Each cover of a stack behind the one before it: the size of its column
 *  on a phone, a fixed size beside the name from lg. */
const STACK = [
    "left-0 z-20 w-[84%] lg:w-[78px]",
    "left-[16%] z-10 w-[76%] lg:left-[40px] lg:w-[70px]",
    "left-[31%] w-[69%] lg:left-[80px] lg:w-[62px]",
];
/** How much of each shelf to ask for. Played is what the year's chart asks
 *  for further down, so the two share one answer. */
const COVERS_FROM: Record<Shelf, number> = {
    played: YEAR_LOGS,
    backlog: STACK.length,
    wishlist: STACK.length,
};
const BOX =
    "relative isolate block aspect-[100/112] w-full lg:aspect-auto lg:h-[104px] lg:w-[142px] lg:shrink-0";

const Stack = ({
    entries,
    empty,
}: {
    entries: ShelfEntry[] | undefined;
    empty: boolean;
}) => {
    if (empty) {
        return (
            <span className={BOX}>
                <span
                    className={cn(
                        "absolute bottom-0 grid aspect-3/4 place-items-center rounded-sm border border-dashed border-strong text-content-muted transition-colors group-hover:border-brand group-hover:text-brand-text",
                        STACK[0]
                    )}
                >
                    <Plus size={20} aria-hidden />
                </span>
            </span>
        );
    }
    return (
        <span className={BOX}>
            {STACK.map((place, i) => {
                const entry = entries?.[i];
                if (entries && !entry) return null;
                return (
                    <span
                        key={i}
                        className={cn("absolute bottom-0 block", place)}
                    >
                        {entry ? (
                            <GameCover
                                coverUrl={entry.game?.coverUrl ?? null}
                                title=""
                                sizes="120px"
                                className="aspect-3/4 w-full rounded-sm shadow-cover"
                            />
                        ) : (
                            <Skeleton className="aspect-3/4 w-full" />
                        )}
                    </span>
                );
            })}
        </span>
    );
};

const Tile = ({
    shelf,
    username,
    count,
}: {
    shelf: Shelf;
    username: string;
    /** Not known yet when missing. */
    count: number | undefined;
}) => {
    const { data } = useMyShelf(shelf, { limit: COVERS_FROM[shelf] });
    const { label } = STATUS_PRESENTATION[shelf];
    const figure = count === undefined ? undefined : formatCount(count);
    return (
        <Link
            to={shelfPath(username, shelf)}
            aria-label={figure ? `${label} ${figure}` : label}
            className="group block min-w-0 rounded-sm lift hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand lg:flex lg:items-center lg:gap-6 lg:rounded-lg lg:bg-surface-raised lg:p-4 lg:shadow-plate"
        >
            <Stack entries={data?.data} empty={count === 0} />
            <span className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 lg:mt-0 lg:flex-1 lg:justify-start lg:gap-x-2.5">
                <span className="text-body-sm font-semibold text-content sm:text-name">
                    {label}
                </span>
                {figure ? (
                    <span className="font-mono text-body-sm text-content-secondary tabular-nums lg:text-body">
                        {figure}
                    </span>
                ) : (
                    <Skeleton className="h-4 w-5" />
                )}
            </span>
            <ArrowRight
                size={18}
                aria-hidden
                className="hidden text-content-muted transition-transform group-hover:translate-x-0.5 xl:block"
            />
        </Link>
    );
};

const GRID = "grid grid-cols-3 gap-4 lg:gap-5";

/** Before the account itself is known: the tiles, but not yet links. */
export const ShelfTilesSkeleton = () => (
    <div aria-busy className={GRID}>
        {SHELVES.map((shelf) => (
            <div
                key={shelf}
                className="lg:flex lg:items-center lg:gap-6 lg:rounded-lg lg:bg-surface-raised lg:p-4 lg:shadow-plate"
            >
                <Stack entries={undefined} empty={false} />
                <Skeleton className="mt-2.5 mb-1 h-5 w-16 lg:my-0" />
            </div>
        ))}
    </div>
);

/** Played, Backlog and Wishlist: a few of each one's covers, its name and
 *  how many. */
const ShelfTiles = ({
    username,
    shelves,
}: {
    username: string;
    /** How many games on each shelf, all time. */
    shelves: Record<string, number> | undefined;
}) => (
    <nav aria-label="Your shelves" aria-busy={!shelves} className={GRID}>
        {SHELVES.map((shelf) => (
            <Tile
                key={shelf}
                shelf={shelf}
                username={username}
                count={shelves && (shelves[shelf] ?? 0)}
            />
        ))}
    </nav>
);

export default ShelfTiles;
