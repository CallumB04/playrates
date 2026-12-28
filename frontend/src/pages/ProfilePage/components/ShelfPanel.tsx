import { Link } from "react-router-dom";
import { Dices } from "lucide-react";
import { cardClass } from "../../../components/ui/cardClass";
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
import { useEffect, useState, type ReactNode } from "react";
import { useQuickAdd } from "../../../hooks/queries/useGameLogs";
import { useSuggestedGames } from "../../../hooks/queries/useSuggestions";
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
        cta: "Browse the library",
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

/** What an empty shelf asks above the games it suggests. */
const SUGGEST_TITLE = {
    wishlist: "Any of these for your wishlist?",
    backlog: "Been meaning to play any of these?",
};
type SuggestedShelf = keyof typeof SUGGEST_TITLE;
const canSuggest = (shelf: GameStatus): shelf is SuggestedShelf =>
    shelf in SUGGEST_TITLE;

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
    const empty = EMPTY_COPY[active];
    // An empty Playing shelf, with games waiting to be started.
    const pickFromBacklog = active === "playing" && (counts.backlog ?? 0) > 0;

    const quickAdd = useQuickAdd();
    const bare =
        isMyAccount &&
        !isLoading &&
        !onRetry &&
        !filtered &&
        !search &&
        entries.length === 0;
    /* Once an empty shelf has offered some, they stay for the visit: gone
       after the first, there'd be no adding a second. */
    const [offeredOn, setOfferedOn] = useState<GameStatus | null>(null);
    useEffect(() => {
        if (bare) setOfferedOn(active);
    }, [bare, active]);
    const shelf =
        canSuggest(active) && (bare || offeredOn === active) && isMyAccount
            ? active
            : null;
    const suggested = useSuggestedGames(shelf);
    const offering = shelf !== null && suggested.games.length > 0;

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

            {offering && (
                <div className={cardClass("mt-3 p-5", { padding: "none" })}>
                    <SuggestedGames
                        key={shelf}
                        title={SUGGEST_TITLE[shelf]}
                        games={suggested.games}
                        to={`your ${shelf}`}
                        onAdd={(game) => quickAdd(game.id, game.title, shelf)}
                    />
                    {bare && (
                        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                            <Link
                                to="/library"
                                className={buttonClass("secondary")}
                            >
                                {empty.cta}
                            </Link>
                            <ImportGamesButton>
                                {(open) => (
                                    <Button variant="secondary" onClick={open}>
                                        Import games
                                    </Button>
                                )}
                            </ImportGamesButton>
                        </div>
                    )}
                </div>
            )}

            {!(offering && bare) && (
                <div
                    className={cardClass(
                        list ? "mt-3 p-1.5 sm:p-2" : "mt-3 p-5",
                        {
                            padding: "none",
                        }
                    )}
                >
                    {isLoading || (shelf && bare && suggested.isLoading) ? (
                        <div className="grid grid-cols-2 gap-x-3.5 gap-y-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">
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
                            title={empty.title}
                            body={
                                isMyAccount ? empty.body : "Nothing here yet."
                            }
                            action={
                                isMyAccount ? (
                                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                                        {pickFromBacklog && (
                                            <PickNextButton>
                                                {(open) => (
                                                    <Button
                                                        onClick={open}
                                                        className="w-full sm:w-auto"
                                                    >
                                                        <Dices
                                                            size={16}
                                                            aria-hidden
                                                        />
                                                        Pick my next game
                                                    </Button>
                                                )}
                                            </PickNextButton>
                                        )}
                                        {/* The picker draws from the backlog,
                                        so it's the other way in. */}
                                        {pickFromBacklog ? (
                                            <Button
                                                variant="secondary"
                                                onClick={() =>
                                                    onSelect("backlog")
                                                }
                                                className="w-full sm:w-auto"
                                            >
                                                View backlog
                                            </Button>
                                        ) : (
                                            <Link
                                                to="/library"
                                                className={buttonClass(
                                                    "primary",
                                                    "w-full sm:w-auto"
                                                )}
                                            >
                                                {empty.cta}
                                            </Link>
                                        )}
                                        {/* Nothing imports as playing. */}
                                        {active !== "playing" && (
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
            )}

            <ListFoot pagination={pagination} />
        </section>
    );
};

export default ShelfPanel;
