import type { AdminActivityEvent, AdminActivityRun } from "@playrates/shared";
import type { AdminActivityScope } from "../../../api";
import GameCover from "../../../components/game/GameCover";
import { useAdminActivityRun } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import RunRow from "../components/RunRow";
import { timeInDay } from "../lib/plot";
import ActivityRow, { ActivityLine, ActivityMeta, Face } from "./ActivityRow";
import { runSummary } from "./runSummary";

/** A few of the games, overlapped, the newest on top. */
const Covers = ({ events }: { events: AdminActivityEvent[] }) => {
    const games = [
        ...new Map(
            events.flatMap((e) => (e.game ? [[e.game.id, e.game]] : []))
        ).values(),
    ].slice(0, 4);
    if (games.length === 0) return null;
    return (
        <span className="isolate flex shrink-0 pl-5">
            {games.map((game, i) => (
                <span
                    key={game.id}
                    className={cn(
                        "relative -ml-5",
                        // Two are plenty beside a sentence on a phone.
                        i > 1 && "hidden sm:block"
                    )}
                    style={{ zIndex: games.length - i }}
                >
                    <GameCover
                        coverUrl={game.coverUrl}
                        title={game.title}
                        className="aspect-3/4 w-9 overflow-hidden rounded-xs shadow-cover"
                    />
                </span>
            ))}
        </span>
    );
};

const Contents = ({
    run,
    scope,
    day,
    onFilterGame,
}: {
    run: AdminActivityRun;
    scope: AdminActivityScope;
    day: string;
    onFilterGame?: (gameId: number) => void;
}) => {
    // The few it was drawn with are often all of it.
    const enough = run.samples.length >= run.count;
    const rest = useAdminActivityRun(run.latest.id, scope, !enough);
    const events = rest.data?.pages.flatMap((page) => page.data) ?? run.samples;
    return (
        <>
            {events.map((event) => (
                <ActivityRow
                    key={event.id}
                    event={event}
                    day={day}
                    onFilterGame={onFilterGame}
                    nested
                />
            ))}
            {rest.isError && (
                <li className="px-2 py-2 text-label text-content-muted">
                    The rest didn’t load.
                </li>
            )}
            {rest.hasNextPage && (
                <li className="px-2 py-1">
                    <button
                        type="button"
                        onClick={() => rest.fetchNextPage()}
                        disabled={rest.isFetchingNextPage}
                        className="min-h-11 cursor-pointer text-label font-medium text-brand-text hover:underline sm:min-h-8"
                    >
                        {rest.isFetchingNextPage ? "Loading…" : "Show more"}
                    </button>
                </li>
            )}
        </>
    );
};

/** What someone did over and over in a day, as one line: "finished 14
 *  games", opening to each of them. */
const ActivityRunRow = ({
    run,
    scope,
    day,
    onFilterUser,
    onFilterGame,
}: {
    run: AdminActivityRun;
    scope: AdminActivityScope;
    day: string;
    onFilterUser?: (userId: string) => void;
    onFilterGame?: (gameId: number) => void;
}) => {
    if (run.count === 1) {
        return (
            <ActivityRow
                event={run.latest}
                day={day}
                onFilterUser={onFilterUser}
                onFilterGame={onFilterGame}
            />
        );
    }
    const started = timeInDay(run.startedAt, "");
    const ended = timeInDay(run.latest.createdAt, "");
    return (
        <RunRow
            leading={<Face event={run.latest} />}
            meta={
                <ActivityMeta event={run.latest} rating={null}>
                    <time dateTime={run.latest.createdAt}>
                        {started === ended ? ended : `${started} to ${ended}`}
                    </time>
                </ActivityMeta>
            }
            trailing={<Covers events={run.samples} />}
            renderItems={() => (
                <Contents
                    run={run}
                    scope={scope}
                    day={day}
                    onFilterGame={onFilterGame}
                />
            )}
        >
            <ActivityLine summary={runSummary(run)} />
        </RunRow>
    );
};

export default ActivityRunRow;
