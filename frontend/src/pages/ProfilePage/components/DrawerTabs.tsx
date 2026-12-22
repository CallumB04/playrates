import type { ReactNode } from "react";
import {
    GAME_STATUSES,
    STATUS_PRESENTATION,
    type GameStatus,
} from "../../../constants/gameStatus";
import { formatCount } from "../../../lib/format";
import { cn } from "../../../lib/cn";

interface DrawerTabsProps {
    active: GameStatus;
    counts: Partial<Record<GameStatus, number>>;
    onSelect: (status: GameStatus) => void;
    /** Sits to the right of the control, e.g. "14 games in common". */
    trailing?: ReactNode;
}

/* What each shelf means, on hover: the lapsed and non-native testers
   stalled on "backlog" and wondered where a finished game went. */
const SHELF_MEANING: Record<GameStatus, string> = {
    played: "Games played before, finished or not",
    playing: "Games being played right now",
    backlog: "Games waiting to be started",
    wishlist: "Games wanted, to buy or play one day",
};

/**
 * The shelves as four tiles, as home has them, rather than tabs: a
 * choice of what to show, kept apart in look from the profile's tabs
 * above, which go somewhere. The chosen one takes its shelf's colour.
 */
const DrawerTabs = ({
    active,
    counts,
    onSelect,
    trailing,
}: DrawerTabsProps) => (
    <div className="flex flex-wrap items-center justify-between gap-3">
        <div
            role="tablist"
            aria-label="Shelf sections"
            className="grid w-full grid-cols-4 gap-1.5 sm:flex sm:w-auto sm:flex-wrap sm:gap-2"
        >
            {GAME_STATUSES.map((status) => {
                const { label, accent, chip } = STATUS_PRESENTATION[status];
                const isActive = status === active;
                const n = counts[status];
                const count = n === undefined ? undefined : formatCount(n);

                return (
                    <button
                        key={status}
                        role="tab"
                        aria-selected={isActive}
                        title={SHELF_MEANING[status]}
                        onClick={() => onSelect(status)}
                        className={cn(
                            // The count large over its name on a phone, as
                            // home's shelves are; one line from sm.
                            "flex min-h-15 min-w-0 cursor-pointer flex-col items-start justify-center gap-1.5 rounded-sm border px-2.5 py-2 text-left transition-colors sm:min-h-10 sm:flex-row sm:items-center sm:gap-2 sm:px-3",
                            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                            isActive
                                ? chip
                                : "border-subtle bg-surface-raised text-content-secondary hover:border-strong hover:text-content"
                        )}
                    >
                        <span
                            className={cn(
                                "font-display text-lg leading-none font-semibold tabular-nums sm:hidden",
                                "text-content"
                            )}
                        >
                            {/* Blank until known, at the figure's height. */}
                            {count ?? "\u00a0"}
                        </span>
                        <span className="flex min-w-0 items-center gap-1.5 text-label-sm sm:text-body-sm">
                            <span
                                aria-hidden
                                className={cn(
                                    "size-2 shrink-0 rounded-[2px]",
                                    accent
                                )}
                            />
                            {/* Trimmed to its capitals, as the count is, so
                                the two centre on what the eye sees. */}
                            <span
                                className={cn(
                                    "cap-box",
                                    isActive && "font-medium"
                                )}
                            >
                                {label}
                            </span>
                        </span>
                        {count !== undefined && (
                            <span className="cap-box hidden font-mono text-label-sm text-content-muted tabular-nums sm:block">
                                {count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>

        {trailing}
    </div>
);

export default DrawerTabs;
