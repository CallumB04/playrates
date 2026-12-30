import { useState } from "react";
import { Link } from "react-router-dom";
import {
    GAME_EVENT_GROUP_NAMES,
    type AdminGameEvent,
    type GameEventGroup,
} from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import Dropdown from "../../../components/ui/Dropdown";
import EmptyPlate, { EmptyNote } from "../../../components/ui/EmptyPlate";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import GameCover from "../../../components/game/GameCover";
import LedgerRow, { LedgerList } from "../../../components/ui/LedgerRow";
import { plateClass } from "../../../components/ui/plateClass";
import { cn } from "../../../lib/cn";
import { relativeTime } from "../../../lib/format";
import { useAdminGameEvents } from "../../../hooks/queries/useAdmin";
import RunRow from "../components/RunRow";
import SectionHeader from "../components/SectionHeader";
import ShowOlder from "../components/ShowOlder";
import { SeeAllButton, SeeAllModal } from "../components/SeeAll";
import { useSeeAll } from "../components/useSeeAll";
import { gather, runCount, type Gathered } from "../lib/gather";
import { groupByDay, timeInDay } from "../lib/plot";
import {
    GAME_GROUP_LABELS,
    RUN_SOURCE_WORDS,
    SOURCE_WORDS,
    gameEventMark,
    gameEventSummary,
    gameRunSummary,
} from "./gamePresentation";

/** A call to IGDB is about many games or none; its place stays so the
 *  sentences still line up. */
const NoCover = () => (
    <span
        aria-hidden
        className="aspect-3/4 w-9 shrink-0 rounded-xs border border-dashed border-strong"
    />
);

const EventRow = ({ event, day }: { event: AdminGameEvent; day: string }) => {
    const [open, setOpen] = useState(false);
    const { title, text } = gameEventSummary(event);
    const mark = gameEventMark(event);
    const facts = Object.entries(event.data).filter(([key]) => key !== "title");

    return (
        <li>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                className={cn(
                    "flex w-full cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-left lift hover:bg-surface-hover",
                    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                    open && "bg-surface-hover"
                )}
            >
                {event.game ? (
                    <GameCover
                        coverUrl={event.game.coverUrl}
                        title={event.game.title}
                        className="aspect-3/4 w-9 shrink-0 overflow-hidden rounded-xs shadow-cover"
                    />
                ) : (
                    <NoCover />
                )}
                <span className="min-w-0 flex-1">
                    <span className="block text-body-sm break-words text-content-secondary">
                        {title && (
                            <span className="font-medium text-content">
                                {title}{" "}
                            </span>
                        )}
                        {text}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-label-sm text-content-muted">
                        {mark && (
                            <span
                                className={cn(
                                    "inline-flex items-center gap-1",
                                    mark.className
                                )}
                            >
                                <mark.icon size={11} aria-hidden />
                                {mark.label}
                            </span>
                        )}
                        {event.source && (
                            <span>
                                {SOURCE_WORDS[event.source] ?? event.source}
                            </span>
                        )}
                        <time dateTime={event.createdAt}>
                            {timeInDay(event.createdAt, day) ||
                                relativeTime(event.createdAt)}
                        </time>
                    </span>
                </span>
            </button>

            {open && (
                <div className="pb-2 pl-2 sm:pl-14">
                    <div
                        className={plateClass(
                            "pressed",
                            "shallow",
                            "flex flex-col gap-3 px-3.5 py-3"
                        )}
                    >
                        <LedgerList>
                            <LedgerRow
                                label="When"
                                value={new Date(event.createdAt).toLocaleString(
                                    "en-GB",
                                    { dateStyle: "medium", timeStyle: "short" }
                                )}
                            />
                            <LedgerRow label="Recorded as" value={event.kind} />
                            {event.game?.igdbId && (
                                <LedgerRow
                                    label="IGDB id"
                                    value={event.game.igdbId}
                                />
                            )}
                            {facts.map(([key, value], i) => (
                                <LedgerRow
                                    key={key}
                                    label={key}
                                    value={
                                        <span className="break-all">
                                            {typeof value === "string"
                                                ? value
                                                : JSON.stringify(value)}
                                        </span>
                                    }
                                    rule={i < facts.length - 1}
                                />
                            ))}
                        </LedgerList>
                        {event.game && (
                            <Link
                                to={`/game/${event.game.id}`}
                                className="inline-flex min-h-11 items-center text-label font-medium text-brand-text underline-offset-2 hover:underline sm:min-h-0"
                            >
                                Open {event.game.title}
                            </Link>
                        )}
                    </div>
                </div>
            )}
        </li>
    );
};

/** One kind of thing happening to many games, or many calls to IGDB. */
const EventRun = ({
    run,
    day,
}: {
    run: Gathered<AdminGameEvent>;
    day: string;
}) => {
    const first = run.items[0]!;
    if (run.items.length === 1) return <EventRow event={first} day={day} />;
    const mark = gameEventMark(first);
    const games = run.items.flatMap((e) => (e.game ? [e.game] : []));
    const { count, text } = gameRunSummary(first, runCount(run));
    return (
        <RunRow
            leading={
                games[0] ? (
                    <span className="relative aspect-3/4 w-9 shrink-0">
                        {games.slice(0, 2).map((game, i) => (
                            <span
                                key={`${game.id}-${i}`}
                                className={cn(
                                    "absolute w-7",
                                    i === 0
                                        ? "bottom-0 left-0 z-1"
                                        : "top-0 right-0"
                                )}
                            >
                                <GameCover
                                    coverUrl={game.coverUrl}
                                    title={game.title}
                                    className="aspect-3/4 w-full overflow-hidden rounded-xs shadow-cover"
                                />
                            </span>
                        ))}
                    </span>
                ) : (
                    <NoCover />
                )
            }
            meta={
                <>
                    {mark && (
                        <span
                            className={cn(
                                "inline-flex items-center gap-1",
                                mark.className
                            )}
                        >
                            <mark.icon size={11} aria-hidden />
                            {mark.label}
                        </span>
                    )}
                    {first.source && (
                        <span>
                            {RUN_SOURCE_WORDS[first.source] ??
                                SOURCE_WORDS[first.source] ??
                                first.source}
                        </span>
                    )}
                    <time dateTime={first.createdAt}>
                        {timeInDay(first.createdAt, day) ||
                            relativeTime(first.createdAt)}
                    </time>
                </>
            }
            renderItems={() =>
                run.items.map((event) => (
                    <EventRow key={event.id} event={event} day={day} />
                ))
            }
        >
            <span className="font-medium text-content">{count}</span> {text}
        </RunRow>
    );
};

/** A failed call and one that worked are never the same line. */
const runKey = (e: AdminGameEvent) =>
    `${e.kind}|${e.source}|${gameEventMark(e)?.label}`;

const Days = ({
    events,
    hasMore,
    limit,
}: {
    events: AdminGameEvent[];
    /** Older ones than these are still to load. */
    hasMore: boolean;
    /** Show only the first few rows. */
    limit?: number;
}) => (
    <div className={cardClass("px-1.5 pt-1 pb-2 sm:px-2", { padding: "none" })}>
        {groupByDay(
            gather(events, (e) => e.createdAt, runKey, hasMore).slice(0, limit),
            (run) => run.items[0]!.createdAt
        ).map((day) => (
            <section key={day.key}>
                <h3 className="px-2 pt-3.5 pb-1 text-label text-content-muted">
                    {day.label}
                </h3>
                <ul className="flex flex-col">
                    {day.items.map((run) => (
                        <EventRun
                            key={run.items[0]!.id}
                            run={run}
                            day={day.label}
                        />
                    ))}
                </ul>
            </section>
        ))}
    </div>
);

/** The whole log, filterable, in the popup behind "See all". */
const FullLog = () => {
    const [group, setGroup] = useState<GameEventGroup | undefined>();
    const feed = useAdminGameEvents(group);
    const events = feed.data?.pages.flatMap((page) => page.data) ?? [];

    return (
        <>
            <Dropdown
                aria-label="What to show"
                value={group ?? ""}
                onChange={(value) =>
                    setGroup((value || undefined) as GameEventGroup | undefined)
                }
                options={[
                    { value: "", label: "Everything" },
                    ...GAME_EVENT_GROUP_NAMES.map((name) => ({
                        value: name,
                        label: GAME_GROUP_LABELS[name],
                    })),
                ]}
                className="mb-4 sm:w-60"
            />
            {feed.isPending ? (
                <TextSkeleton lines={6} />
            ) : events.length === 0 ? (
                <EmptyPlate title="Nothing of that kind yet" />
            ) : (
                <div
                    className={cn(
                        "transition-opacity",
                        feed.isPlaceholderData && "opacity-60"
                    )}
                >
                    <Days events={events} hasMore={feed.hasNextPage} />
                    <ShowOlder
                        hasMore={feed.hasNextPage}
                        loading={feed.isFetchingNextPage}
                        onClick={() => feed.fetchNextPage()}
                        end="That’s where the log begins."
                    />
                </div>
            )}
        </>
    );
};

/** The last five things to happen to the catalogue; the rest behind a
 *  popup. */
const GameEventFeed = () => {
    const feed = useAdminGameEvents(undefined);
    const events = feed.data?.pages[0]?.data ?? [];
    const all = useSeeAll();

    return (
        <section>
            <SectionHeader
                title="Latest in the catalogue"
                trailing={
                    events.length > 0 && <SeeAllButton onClick={all.show} />
                }
            />
            {feed.isPending ? (
                <TextSkeleton lines={5} />
            ) : events.length === 0 ? (
                <EmptyNote>
                    Nothing yet. Arrivals, new art and calls to IGDB show up
                    here.
                </EmptyNote>
            ) : (
                <Days events={events} hasMore={feed.hasNextPage} limit={5} />
            )}
            {all.open && (
                <SeeAllModal title="The catalogue log" onClose={all.hide} wide>
                    <FullLog />
                </SeeAllModal>
            )}
        </section>
    );
};

export default GameEventFeed;
