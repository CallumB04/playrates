import { useId, useState } from "react";
import type { Game } from "@playrates/shared";
import Button from "../../../components/ui/Button";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import LoadFailed from "../../../components/ui/LoadFailed";
import { useUpcomingGames } from "../../../hooks/queries/useGames";
import { useWindowSize } from "../../../hooks/useWindowSize";
import { cn } from "../../../lib/cn";
import { getLibraryGamesPerPage } from "../../LibraryPage/lib/gamesPerPage";
import { byMonth } from "../lib/months";
import HubGrid, { HubGridSkeleton } from "./HubGrid";

/** One stop on the timeline: when, and what's out then. */
const Stop = ({
    name,
    year,
    games,
    initial,
}: {
    name: string;
    year?: string;
    games: Game[];
    /** How many show before the rest are asked for: whole rows. */
    initial: number;
}) => {
    const id = useId();
    const [open, setOpen] = useState(false);
    const hidden = games.length - initial;
    return (
        <section aria-labelledby={id} className="relative">
            {/* In the page's own margin once that's wide enough to hold it,
                so the covers keep the full column, and there it follows you
                down its month. */}
            <div className="mb-4 min-[89rem]:absolute min-[89rem]:inset-y-0 min-[89rem]:right-full min-[89rem]:mr-8 min-[89rem]:mb-0 min-[89rem]:w-26">
                <h2
                    id={id}
                    className="flex items-baseline gap-2 min-[89rem]:sticky min-[89rem]:top-24 min-[89rem]:block min-[89rem]:text-right"
                >
                    <span
                        className={cn(
                            "font-display text-[24px] leading-tight font-semibold tracking-[-0.02em] text-content sm:text-[28px]",
                            "min-[89rem]:block min-[89rem]:text-[17px] min-[89rem]:tracking-[-0.01em]"
                        )}
                    >
                        {name}
                    </span>
                    {year && (
                        <span className="text-body-sm text-content-muted">
                            {year}
                        </span>
                    )}
                </h2>
            </div>
            <span
                aria-hidden
                className="absolute top-2 -left-5 hidden size-2.5 -translate-x-1/2 rounded-full bg-brand ring-4 ring-surface min-[89rem]:block"
            />
            <HubGrid
                games={open ? games : games.slice(0, initial)}
                sort="upcoming"
            />
            {hidden > 0 && (
                <Button
                    variant="secondary"
                    onClick={() => setOpen((was) => !was)}
                    aria-expanded={open}
                    aria-describedby={id}
                    className="mt-5 w-full sm:w-auto"
                >
                    {open ? "Show less" : `Show ${hidden} more`}
                </Button>
            )}
        </section>
    );
};

/**
 * What's coming, month by month down a line. Each month opens on a couple
 * of rows, so a busy one doesn't bury the next.
 */
const ReleaseTimeline = () => {
    const { width } = useWindowSize();
    const {
        data,
        isLoading,
        isError,
        refetch,
        hasNextPage,
        isFetchingNextPage,
        fetchNextPage,
    } = useUpcomingGames();
    const perPage = getLibraryGamesPerPage(width);

    if (isLoading) return <HubGridSkeleton tiles={perPage} />;
    if (isError && !data)
        return (
            <LoadFailed
                title="These games didn’t load"
                onRetry={() => void refetch()}
            />
        );
    const { months, undated } = byMonth(
        data?.pages.flatMap((page) => page.data) ?? []
    );
    if (months.length === 0 && undated.length === 0)
        return (
            <EmptyPlate
                title="Nothing here yet"
                body="Browse the library for everything else."
            />
        );

    // Two rows from a tablet up, three on a phone, where a row is three.
    const initial =
        width >= 1280 ? 14 : width >= 1024 ? 12 : width >= 768 ? 10 : 9;
    return (
        <div className="relative flex flex-col gap-12 pt-2 sm:gap-14">
            <span
                aria-hidden
                className="bg-border-strong absolute top-4 bottom-0 -left-5 hidden w-px -translate-x-1/2 min-[89rem]:block"
            />
            {months.map((month) => (
                <Stop
                    key={month.key}
                    name={month.name}
                    year={month.year}
                    games={month.games}
                    initial={initial}
                />
            ))}
            {/* Before the undated ones: the months it brings go above them. */}
            {hasNextPage && (
                <Button
                    variant="secondary"
                    disabled={isFetchingNextPage}
                    onClick={() => void fetchNextPage()}
                    className="w-full sm:w-auto sm:self-start"
                >
                    Show later games
                </Button>
            )}
            {undated.length > 0 && (
                <Stop
                    name="No release date yet"
                    games={undated}
                    initial={initial}
                />
            )}
        </div>
    );
};

export default ReleaseTimeline;
