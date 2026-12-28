import { Link } from "react-router-dom";
import { Dices } from "lucide-react";
import type { ShelfEntry } from "@playrates/shared";
import type { GameLogSort, Platform } from "@playrates/shared";
import type { GameStatus } from "../../../constants/gameStatus";
import type { PaginationState } from "../../../hooks/usePagination";
import type { TileAction } from "../../../components/game/GameTile";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import ImportGamesButton from "../../../components/import/ImportGamesButton";
import { TileSkeleton } from "../../../components/ui/Skeleton";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import LoadFailed from "../../../components/ui/LoadFailed";
import PickNextBand from "../../../components/pickNext/PickNextBand";
import PickNextButton from "../../../components/pickNext/PickNextButton";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";
import DrawerTabs from "./DrawerTabs";
import ShelfTile from "./ShelfTile";
import ListFoot from "./ListFoot";
import type { ReactNode } from "react";
import { useBacklogToStart } from "../../../hooks/queries/useSuggestions";
import { useStartFromBacklog } from "../lib/useStartFromBacklog";
import SuggestedGames from "./SuggestedGames";

interface ShelfPanelProps {
    active: GameStatus;
    counts: Partial<Record<GameStatus, number>>;
    onSelect: (status: GameStatus) => void;
    entries: ShelfEntry[];
    platforms: Platform[];
    isLoading: boolean;
    /** Asks again, for a shelf that didn't load: given, it says so. */
    onRetry?: () => void;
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

const EMPTY_TITLE: Record<GameStatus, string> = {
    played: "No played games yet",
    playing: "Nothing in progress",
    backlog: "Your backlog is empty",
    wishlist: "Your wishlist is empty",
};

/** An empty shelf of someone else's. */
const THEIR_EMPTY_TITLE: Record<GameStatus, string> = {
    played: "No played games yet",
    playing: "Not playing anything",
    backlog: "Nothing in their backlog",
    wishlist: "Nothing on their wishlist",
};

const GRID =
    "grid grid-cols-2 gap-x-3.5 gap-y-5 sm:grid-cols-4 sm:gap-x-4 sm:gap-y-6 md:grid-cols-5 xl:grid-cols-7";

/** An empty Playing shelf with a backlog behind it: start one of those, or
 *  have one picked. */
const StartOne = () => {
    const games = useBacklogToStart();
    const start = useStartFromBacklog();
    return (
        <div className="flex w-full flex-col items-center gap-5">
            {games.length > 0 && (
                <SuggestedGames
                    centred
                    title="Any of these you’d like to start?"
                    games={games}
                    label={(title) => `Start playing ${title}`}
                    onPick={start}
                />
            )}
            <PickNextButton>
                {(open) => (
                    <Button
                        variant="secondary"
                        onClick={open}
                        className="w-full sm:w-auto"
                    >
                        <Dices size={16} aria-hidden />
                        Pick one for me
                    </Button>
                )}
            </PickNextButton>
        </div>
    );
};

/** One plain way on from a shelf with nothing on it. */
const ToTheLibrary = ({ imports }: { imports: boolean }) => (
    <div className="flex w-full flex-col justify-center gap-2 sm:flex-row">
        <Link
            to="/library"
            className={buttonClass("primary", "w-full sm:w-auto")}
        >
            Browse the library
        </Link>
        {imports && (
            <ImportGamesButton>
                {(open) => (
                    <Button
                        variant="secondary"
                        onClick={open}
                        className="w-full sm:w-auto"
                    >
                        Import games
                    </Button>
                )}
            </ImportGamesButton>
        )}
    </div>
);

/** The picker over the art of the backlog's most hyped games: the shelf's
 *  own entries come without their art, and in whatever order it's sorted. */
const BacklogBanner = () => {
    const { data } = useMyShelf("backlog", { limit: 8, sort: "hype" });
    return (
        <PickNextBand
            compact
            arts={(data?.data ?? []).map((e) => e.game?.artworkUrl)}
        >
            <p className="text-body-sm font-medium text-content">
                Not playing anything
            </p>
            <p className="mt-0.5 text-label text-content-secondary sm:text-body-sm">
                Can’t choose? Let us pick one from your backlog
            </p>
        </PickNextBand>
    );
};

/** Tabs, grid and pagination — the drawer and its contents. */
const ShelfPanel = ({
    active,
    counts,
    onSelect,
    entries,
    platforms,
    isLoading,
    onRetry,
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
    // An empty Playing shelf, with games waiting to be started.
    const startFromBacklog = active === "playing" && (counts.backlog ?? 0) > 0;

    return (
        <section>
            <DrawerTabs
                active={active}
                counts={counts}
                onSelect={onSelect}
                trailing={trailing}
            />
            {/* Nothing on the go, and a backlog to start from: the picker
                between the tabs and the games it picks from. */}
            {isMyAccount &&
                active === "backlog" &&
                entries.length > 0 &&
                counts.playing === 0 && (
                    <div className="mt-3">
                        <BacklogBanner />
                    </div>
                )}

            <div className="mt-5">
                {isLoading ? (
                    <div className={GRID}>
                        {Array.from(
                            { length: Math.min(perPage, 14) },
                            (_, i) => (
                                <TileSkeleton key={i} />
                            )
                        )}
                    </div>
                ) : onRetry ? (
                    <LoadFailed
                        title="These games didn’t load"
                        onRetry={onRetry}
                    />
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
                        title={
                            (isMyAccount ? EMPTY_TITLE : THEIR_EMPTY_TITLE)[
                                active
                            ]
                        }
                        action={
                            isMyAccount ? (
                                startFromBacklog ? (
                                    <StartOne />
                                ) : (
                                    // Nothing imports as playing.
                                    <ToTheLibrary
                                        imports={active !== "playing"}
                                    />
                                )
                            ) : undefined
                        }
                    />
                ) : list ? (
                    list
                ) : (
                    <div className={`${GRID} stagger`}>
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
