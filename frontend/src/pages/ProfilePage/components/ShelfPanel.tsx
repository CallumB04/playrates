import { Link } from "react-router-dom";
import { cardClass } from "../../../components/ui/cardClass";
import type { ShelfEntry } from "@playrates/shared";
import type { GameLogSort, Platform } from "@playrates/shared";
import type { GameStatus } from "../../../constants/gameStatus";
import type { PaginationState } from "../../../hooks/usePagination";
import type { TileAction } from "../../../components/game/GameTile";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import SteamImportButton from "../../../components/steam/SteamImportButton";
import { TileSkeleton } from "../../../components/ui/Skeleton";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import DrawerTabs from "./DrawerTabs";
import ShelfTile from "./ShelfTile";
import ListFoot from "./ListFoot";
import type { ReactNode } from "react";

interface ShelfPanelProps {
    active: GameStatus;
    counts: Partial<Record<GameStatus, number>>;
    onSelect: (status: GameStatus) => void;
    entries: ShelfEntry[];
    platforms: Platform[];
    isLoading: boolean;
    pagination: PaginationState;
    perPage: number;
    buildTileActions: (entry: ShelfEntry) => TileAction[];
    isMyAccount: boolean;
    /** Decides the figure each tile prints, as well as the order. */
    sort: GameLogSort;
    trailing?: ReactNode;
    /** Shown in place of the grid, for a shelf laid out its own way. */
    list?: ReactNode;
    /** A filter is narrowing it, so an empty shelf may only be filtered
     *  empty. */
    filtered?: boolean;
    /** A title search narrowing it, said back in its empty state. */
    search?: string;
}

// Every empty shelf sends you somewhere.
const EMPTY_COPY: Record<
    GameStatus,
    { title: string; body: string; cta: string }
> = {
    played: {
        title: "No played games yet",
        body: "Games you mark as played appear here.",
        cta: "Find a game to log",
    },
    playing: {
        title: "Nothing in progress",
        body: "Games you mark as playing appear here.",
        cta: "Find a game to log",
    },
    backlog: {
        title: "Your backlog is empty",
        body: "Games you add to your backlog appear here.",
        cta: "Browse the library",
    },
    wishlist: {
        title: "Your wishlist is empty",
        body: "Games you add to your wishlist appear here.",
        cta: "Browse the library",
    },
};

/* What each shelf means, under its tab: the lapsed and non-native testers
   stalled on "backlog" and wondered where a finished game went. */
const SHELF_MEANING: Record<GameStatus, string> = {
    played: "Games played before, finished or not.",
    playing: "Games being played right now.",
    backlog: "Games waiting to be started.",
    wishlist: "Games wanted, to buy or play one day.",
};

/** Tabs, grid and pagination — the drawer and its contents. */
const ShelfPanel = ({
    active,
    counts,
    onSelect,
    entries,
    platforms,
    isLoading,
    pagination,
    perPage,
    buildTileActions,
    isMyAccount,
    sort,
    trailing,
    list,
    filtered = false,
    search,
}: ShelfPanelProps) => {
    const empty = EMPTY_COPY[active];

    return (
        <section>
            <DrawerTabs
                active={active}
                counts={counts}
                onSelect={onSelect}
                trailing={trailing}
            />
            <p className="mt-2 px-1 text-label-sm text-content-muted">
                {SHELF_MEANING[active]}
            </p>

            <div
                className={cardClass(list ? "mt-3 p-1.5 sm:p-2" : "mt-3 p-5", {
                    padding: "none",
                })}
            >
                {isLoading ? (
                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">
                        {Array.from(
                            { length: Math.min(perPage, 14) },
                            (_, i) => (
                                <TileSkeleton key={i} />
                            )
                        )}
                    </div>
                ) : entries.length === 0 && (filtered || search) ? (
                    <EmptyPlate
                        title="Nothing matches"
                        body={
                            search
                                ? `Nothing on this shelf has “${search}” in its title${filtered ? " with these filters" : ""}.`
                                : "No games on this shelf match the filters."
                        }
                    />
                ) : entries.length === 0 ? (
                    <EmptyPlate
                        title={empty.title}
                        body={isMyAccount ? empty.body : "Nothing here yet."}
                        action={
                            isMyAccount ? (
                                <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                                    <Link
                                        to="/library"
                                        className={buttonClass(
                                            "primary",
                                            "w-full sm:w-auto"
                                        )}
                                    >
                                        {empty.cta}
                                    </Link>
                                    {/* A Steam import fills these two. */}
                                    {(active === "played" ||
                                        active === "backlog") && (
                                        <SteamImportButton>
                                            {(open) => (
                                                <Button
                                                    variant="secondary"
                                                    onClick={open}
                                                    className="w-full sm:w-auto"
                                                >
                                                    Import from Steam
                                                </Button>
                                            )}
                                        </SteamImportButton>
                                    )}
                                </div>
                            ) : undefined
                        }
                    />
                ) : list ? (
                    list
                ) : (
                    <div className="grid stagger grid-cols-2 gap-x-3.5 gap-y-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">
                        {entries.map((entry) => (
                            <ShelfTile
                                key={entry.gameId}
                                entry={entry}
                                shelf={active}
                                sort={sort}
                                platforms={platforms}
                                actions={buildTileActions(entry)}
                            />
                        ))}
                    </div>
                )}
            </div>

            <ListFoot pagination={pagination} />
        </section>
    );
};

export default ShelfPanel;
