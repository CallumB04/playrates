import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Dices, Gamepad2, List as ListIcon, Pencil } from "lucide-react";
import { type Game, type UserStats } from "@playrates/shared";
import { type GameLogWithGame } from "../../../api";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";
import GameCover from "../../../components/game/GameCover";
import ArtBackdrop from "../../../components/game/ArtBackdrop";
import ArtBand from "../../../components/game/ArtBand";
import Button from "../../../components/ui/Button";
import PickNextBand from "../../../components/pickNext/PickNextBand";
import PickNextButton from "../../../components/pickNext/PickNextButton";
import Progress from "../../../components/ui/Progress";
import RatingBadge from "../../../components/ui/RatingBadge";
import { buttonClass } from "../../../components/ui/buttonClass";
import { cardClass } from "../../../components/ui/cardClass";
import Skeleton from "../../../components/ui/Skeleton";
import YearChart from "./YearChart";
import { usePlayedOn } from "../../../components/gamelog/usePlayedOn";
import {
    GAME_STATUSES,
    STATUS_PRESENTATION,
} from "../../../constants/gameStatus";
import {
    formatCount,
    formatHours,
    formatPercent,
    plural,
} from "../../../lib/format";
import { completionTone } from "../../../lib/completionTone";
import { cn } from "../../../lib/cn";
import { profilePath, shelfPath } from "../../../lib/profilePaths";
import { useMyLists } from "../../../hooks/queries/useLists";

interface ReEntryPlateProps {
    username: string;
    /** First name where they have set one, username otherwise. */
    displayName: string;
    /** Nothing logged yet, so not "welcome back". Undefined until their
     *  logs arrive, and the greeting waits rather than guess. */
    isNew: boolean | undefined;
    /** The games on the go, most recently touched first. Undefined while
     *  loading, and so are the two below. */
    playing: GameLogWithGame[] | undefined;
    /** How many games on each shelf, all time. */
    shelves: Record<string, number> | undefined;
    /** This year's played logs, for the chart. */
    yearLogs: GameLogWithGame[] | undefined;
    yearStats: UserStats | undefined;
    /** This week's trending games, for one to suggest with nothing on the
     *  go and nothing on the backlog. */
    trending: Game[] | undefined;
    onUpdateLog: (log: GameLogWithGame) => void;
}

const EYEBROW = "text-label-sm font-medium tracking-[0.14em] uppercase";

/** Covers in the row under the game on the go, before the rest are counted. */
const ON_THE_GO_SHOWN = 5;

const completionOf = (log: GameLogWithGame): number | null =>
    log.achievementsTotal
        ? Math.min(1, (log.achievementsCompleted ?? 0) / log.achievementsTotal)
        : null;

const waiting = (backlog: number) =>
    `${formatCount(backlog)} ${plural(backlog, "game")}`;

/** A run's figures on one line, each in the page's own colour with a word
 *  saying what it is. Only those it has: a dash would be noise here. */
const RunFigures = ({ log }: { log: GameLogWithGame }) => {
    const completion = completionOf(log);
    if (log.hoursPlayed === null && log.rating === null && completion === null)
        return (
            <p className="text-body-sm text-content-muted">
                No hours or rating yet
            </p>
        );
    return (
        <dl className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2 text-label-sm text-content-secondary sm:flex-none">
            {log.hoursPlayed !== null && (
                <div className="flex items-baseline gap-1.5">
                    <dd className="font-mono text-body font-medium text-content">
                        {formatHours(log.hoursPlayed)}
                    </dd>
                    <dt>played</dt>
                </div>
            )}
            {log.rating !== null && (
                <div className="flex items-baseline gap-1.5">
                    <dd>
                        <RatingBadge value={log.rating} size="md" />
                    </dd>
                    <dt>your rating</dt>
                </div>
            )}
            {completion !== null && (
                <div className="flex items-center gap-2">
                    <dd className="flex items-center gap-2">
                        <Progress
                            size="sm"
                            value={completion}
                            label="Achievements earned"
                            fillClassName={completionTone(completion).fill}
                            className="w-16"
                        />
                        <span
                            className={cn(
                                "font-mono text-body font-medium",
                                completionTone(completion).text
                            )}
                        >
                            {formatPercent(completion)}
                        </span>
                    </dd>
                    <dt>achievements</dt>
                </div>
            )}
        </dl>
    );
};

/** Another game to start beside these, kept quiet: what's being played
 *  comes first. */
const PickAnother = () => (
    <PickNextButton>
        {(open) => (
            <button
                type="button"
                onClick={open}
                className="relative inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-label-sm text-content-secondary before:absolute before:-inset-x-1 before:-inset-y-3 before:content-[''] hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
                <Dices size={14} aria-hidden />
                Pick another game
            </button>
        )}
    </PickNextButton>
);

/** Every game on the go as a small cover, the one shown above ringed: a
 *  row that never moves, so picking another only moves the ring. */
const OnTheGo = ({
    playing,
    openId,
    onTheGo,
    username,
    onOpen,
    extra,
}: {
    playing: GameLogWithGame[];
    openId: number;
    onTheGo: number;
    username: string;
    onOpen: (id: number) => void;
    /** Opposite the heading, on its line. */
    extra?: ReactNode;
}) => {
    const overflow = onTheGo > ON_THE_GO_SHOWN;
    const shown = playing.slice(
        0,
        overflow ? ON_THE_GO_SHOWN - 1 : ON_THE_GO_SHOWN
    );
    return (
        <div
            className={cn(
                "flex gap-3 sm:flex-col sm:items-stretch sm:justify-start sm:gap-2",
                extra ? "flex-col gap-2.5" : "items-center justify-between"
            )}
        >
            <div className="flex items-center justify-between gap-4">
                <p className="text-label-sm text-content-muted">
                    <span className="font-mono text-content-secondary">
                        {formatCount(onTheGo)}
                    </span>{" "}
                    {plural(onTheGo, "game")}
                </p>
                {extra}
            </div>
            <ul className="flex items-center gap-2">
                {shown.map((log) => {
                    const open = log.id === openId;
                    return (
                        <li key={log.id}>
                            <button
                                type="button"
                                onClick={() => onOpen(log.id)}
                                aria-pressed={open}
                                aria-label={log.game?.title ?? "A game"}
                                className={cn(
                                    "block aspect-3/4 w-11 cursor-pointer overflow-hidden rounded-xs lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                                    open
                                        ? "ring-2 ring-brand ring-offset-2 ring-offset-surface-raised"
                                        : "opacity-75 hover:opacity-100"
                                )}
                            >
                                <GameCover
                                    coverUrl={log.game?.coverUrl ?? null}
                                    title={log.game?.title ?? ""}
                                    className="size-full"
                                />
                            </button>
                        </li>
                    );
                })}
                {overflow && (
                    <li>
                        <Link
                            to={shelfPath(username, "playing")}
                            aria-label={`See all ${formatCount(onTheGo)}`}
                            className="grid aspect-3/4 w-11 place-items-center rounded-xs border border-subtle bg-surface-sunken font-mono text-label-sm font-semibold text-content-secondary lift hover:border-strong hover:text-content"
                        >
                            +{formatCount(onTheGo - shown.length)}
                        </Link>
                    </li>
                )}
            </ul>
        </div>
    );
};

/** A game the card suggests, from the backlog or the catalogue. */
type Suggested = Pick<Game, "id" | "title" | "coverUrl" | "artworkUrl">;

/** How many games' art the card fades through. */
const ARTS = 8;

/** The words on the left of the card with nothing on the go: what to do,
 *  and why it's this. */
const Nothing = ({ title, note }: { title: string; note: string }) => (
    <>
        <h2
            id="now-playing"
            className="font-display text-lg leading-tight text-content sm:text-2xl"
        >
            {title}
        </h2>
        <p className="mt-1 text-label text-content-secondary sm:text-body-sm">
            {note}
        </p>
    </>
);

const LIBRARY = (
    <Link to="/library" className={buttonClass("primary", "w-full sm:w-auto")}>
        <Gamepad2 size={16} aria-hidden />
        Browse the library
    </Link>
);

/** Nothing on the go and nothing to suggest: the one thing to do next. */
const StartSomething = ({ arts = [] }: { arts?: Suggested[] }) => (
    <ArtBand
        labelledBy="now-playing"
        arts={arts.map((g) => g.artworkUrl)}
        action={LIBRARY}
    >
        <Nothing
            title="Start something new"
            note="Your Playing shelf and backlog are both empty"
        />
    </ArtBand>
);

/** Games waiting on the backlog: the picker, over their art. */
const BacklogPick = ({ backlog }: { backlog: number }) => {
    const { data, isPending } = useMyShelf("backlog", {
        limit: ARTS,
        sort: "hype",
    });
    if (isPending) return <NowPlayingSkeleton />;
    return (
        <PickNextBand
            labelledBy="now-playing"
            arts={(data?.data ?? []).map((entry) => entry.game?.artworkUrl)}
        >
            <Nothing
                title="You’re not playing anything"
                note={`${waiting(backlog)} waiting in your backlog`}
            />
        </PickNextBand>
    );
};

/** Nothing on the go: the picker with a backlog, and without one the
 *  library, over this week's trending art. */
const NothingOnTheGo = ({
    backlog,
    trending,
}: {
    backlog: number;
    trending: Suggested[] | undefined;
}) =>
    backlog > 0 ? (
        <BacklogPick backlog={backlog} />
    ) : (
        <StartSomething arts={trending?.slice(0, ARTS)} />
    );

/** The card's own outline while what's on the go loads: a cover, a title
 *  and a line of figures, so nothing reads as empty before it is. */
const NowPlayingSkeleton = () => (
    <div
        aria-busy
        className={cardClass(
            "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 p-4 sm:gap-x-5 sm:p-5",
            { padding: "none" }
        )}
    >
        <Skeleton className="aspect-3/4 w-16 sm:row-span-2 sm:w-22" />
        <div className="flex min-w-0 flex-col gap-2 self-center sm:self-auto">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-3/5 sm:h-7" />
            <Skeleton className="h-3 w-32" />
        </div>
        <div className="col-span-2 flex items-center justify-between gap-4 sm:col-span-1 sm:col-start-2 sm:justify-start">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="size-11 sm:h-8 sm:w-20" />
        </div>
    </div>
);

/**
 * The game you're playing, in full, and the rest of what's on the go as
 * covers to switch between. The most recently touched leads, as "now"
 * means; nothing on the go asks for something to start instead.
 */
const NowPlaying = ({
    playing,
    username,
    shelves,
    trending,
    onUpdateLog,
}: {
    playing: GameLogWithGame[] | undefined;
    username: string;
    shelves: Record<string, number> | undefined;
    trending: Suggested[] | undefined;
    onUpdateLog: (log: GameLogWithGame) => void;
}) => {
    const [openId, setOpenId] = useState<number | null>(null);
    const open = playing?.find((l) => l.id === openId) ?? playing?.[0];
    const playedOn = usePlayedOn()(open ?? { system: null, platform: null });

    // With nothing on the go, the call to action also waits for the
    // shelves: what it offers depends on the backlog.
    if (!playing || (!open && !shelves)) return <NowPlayingSkeleton />;
    if (!open?.game) {
        return (
            <NothingOnTheGo
                backlog={shelves?.backlog ?? 0}
                trending={trending}
            />
        );
    }

    const game = open.game;
    const PlatformIcon = playedOn.Icon;
    const onTheGo = Math.max(shelves?.playing ?? 0, playing.length);
    const backlog = (shelves?.backlog ?? 0) > 0;

    return (
        <section
            aria-labelledby="now-playing"
            className={cardClass("relative isolate overflow-hidden", {
                padding: "none",
            })}
        >
            {/* The game's own art, fading out before the words: enough to
                say which world you're in, never in the way. */}
            <ArtBackdrop url={game.artworkUrl} />
            <div className="relative flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:gap-8">
                {/* The figures sit under the title from a phone's width up;
                    on a phone they take the card's width under the cover,
                    over the button. */}
                <div
                    key={open.id}
                    className="grid min-w-0 flex-1 animate-fade-up grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:gap-x-5"
                >
                    <Link
                        to={`/game/${game.id}`}
                        tabIndex={-1}
                        aria-hidden
                        className="shrink-0 lift sm:row-span-2"
                    >
                        <GameCover
                            coverUrl={game.coverUrl}
                            title={game.title}
                            className="aspect-3/4 w-16 overflow-hidden rounded-sm shadow-cover sm:w-22"
                        />
                    </Link>
                    <div className="min-w-0 self-center sm:self-auto">
                        <div className="flex items-center justify-between gap-4">
                            <h2
                                id="now-playing"
                                className="text-label-sm text-content-muted"
                            >
                                Now playing
                            </h2>
                            {/* With more on the go, it sits by their
                                covers. */}
                            {backlog && playing.length === 1 && <PickAnother />}
                        </div>
                        <Link
                            to={`/game/${game.id}`}
                            className="mt-0.5 line-clamp-2 font-display text-xl leading-tight text-content hover:text-brand-text sm:text-2xl"
                        >
                            {game.title}
                        </Link>
                        {playedOn.name && (
                            <p className="mt-1.5 inline-flex items-center gap-1.5 text-label-sm text-content-secondary">
                                <PlatformIcon size={13} aria-hidden />
                                {playedOn.name}
                            </p>
                        )}
                    </div>
                    <div className="col-span-2 flex flex-col gap-3.5 sm:col-span-1 sm:col-start-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-start sm:gap-x-5 sm:gap-y-3">
                        <RunFigures log={open} />
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onUpdateLog(open)}
                            className="max-sm:h-11 max-sm:w-full"
                        >
                            <Pencil size={14} aria-hidden />
                            Update
                        </Button>
                    </div>
                </div>

                {playing.length > 1 && (
                    <div className="border-t border-subtle pt-3.5 lg:border-t-0 lg:pt-0 lg:pl-8">
                        <OnTheGo
                            playing={playing}
                            openId={open.id}
                            onTheGo={onTheGo}
                            username={username}
                            onOpen={setOpenId}
                            extra={backlog && <PickAnother />}
                        />
                    </div>
                )}
            </div>
        </section>
    );
};

/** The four shelves and the member's lists as tiles, each a count and its
 *  name and a link to it. From lg the name sits at the far end, so a wide
 *  tile is used across; on a phone the swatch sits in the corner, as beside
 *  the name it cuts "Wishlist" short. */
const Shelves = ({
    username,
    shelves,
}: {
    /** Undefined before the account is known: the tiles, but not yet links. */
    username?: string;
    shelves: Record<string, number> | undefined;
}) => {
    const lists = useMyLists(undefined, !!username).data;
    const tiles = [
        ...GAME_STATUSES.map((status) => ({
            key: status,
            label: STATUS_PRESENTATION[status].label,
            mark: (
                <span
                    aria-hidden
                    className={cn(
                        "size-2 rounded-[2px]",
                        STATUS_PRESENTATION[status].accent
                    )}
                />
            ),
            count: shelves && (shelves[status] ?? 0),
            to: username && shelfPath(username, status),
        })),
        {
            key: "lists",
            label: "Lists",
            mark: (
                <ListIcon aria-hidden className="size-3 text-content-muted" />
            ),
            count: lists?.length,
            to: username && profilePath(username, "lists"),
        },
    ];
    return (
        <nav
            aria-label="Your shelves"
            aria-busy={!shelves}
            className="grid grid-cols-4 gap-1.5 sm:grid-cols-5 sm:gap-2 lg:gap-3"
        >
            {tiles.map(({ key, label, mark, count, to }) => {
                const figure =
                    count === undefined ? undefined : formatCount(count);
                const cell = cn(
                    "group relative flex min-h-11 min-w-0 flex-col justify-center gap-1 rounded-sm bg-surface-raised px-2 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-3 lg:flex-row lg:items-center lg:justify-between lg:gap-3 lg:px-4 lg:py-3",
                    // Five across a phone leaves a long count no room;
                    // lists are a tab away on the profile.
                    key === "lists" && "max-sm:hidden"
                );
                const body = (
                    <>
                        {figure ? (
                            <span className="font-display text-xl leading-none font-semibold tracking-tight text-content tabular-nums sm:text-2xl lg:text-[28px]">
                                {figure}
                            </span>
                        ) : (
                            // The figure's own height, so nothing shifts
                            // when it lands.
                            <span className="flex h-5 items-center sm:h-6 lg:h-7">
                                <Skeleton className="h-5 w-8" />
                            </span>
                        )}
                        <span className="flex min-w-0 items-center gap-1.5 text-label-sm text-content-secondary transition-colors group-hover:text-content lg:text-body-sm">
                            <span className="absolute top-2.5 right-2 grid shrink-0 place-items-center sm:top-3 sm:right-3 lg:static">
                                {mark}
                            </span>
                            <span className="truncate">{label}</span>
                        </span>
                    </>
                );
                return to ? (
                    <Link
                        key={key}
                        to={to}
                        // Name first when read aloud, as the figure leads
                        // only for the eye.
                        aria-label={figure ? `${label} ${figure}` : label}
                        className={cell}
                    >
                        {body}
                    </Link>
                ) : (
                    <div key={key} className={cell}>
                        {body}
                    </div>
                );
            })}
        </nav>
    );
};

/** This year in three figures and twelve bars, beside the greeting. */
const YearGlance = ({
    yearLogs,
    yearStats,
}: {
    yearLogs: GameLogWithGame[] | undefined;
    yearStats: UserStats | undefined;
}) => (
    <div className="w-[320px]" aria-busy={!yearStats || !yearLogs}>
        <div className="mb-2.5 flex items-center justify-between gap-4">
            <span className={cn(EYEBROW, "text-content-muted")}>
                Your {new Date().getFullYear()}
            </span>
            {yearStats ? (
                <span className="flex items-center gap-3 text-label-sm text-content-secondary">
                    <span>
                        <span className="font-mono text-content">
                            {formatCount(yearStats.gameCount)}
                        </span>{" "}
                        logged
                    </span>
                    <span className="font-mono text-content">
                        {formatHours(yearStats.hoursPlayed)}
                    </span>
                    {yearStats.averageRating != null && (
                        <RatingBadge value={yearStats.averageRating} average />
                    )}
                </span>
            ) : (
                <Skeleton className="h-3 w-28" />
            )}
        </div>
        <YearChart
            logs={yearLogs ?? []}
            loading={!yearLogs}
            barsClassName="h-10"
            emptyNote="Nothing finished this year yet"
        />
    </div>
);

/** Today's date over the greeting, and the year beside them with room.
 *  Without a greeting yet, a bar of its size holds the place. */
const Greeting = ({
    greeting,
    yearLogs,
    yearStats,
}: {
    greeting: string | undefined;
    yearLogs: GameLogWithGame[] | undefined;
    yearStats: UserStats | undefined;
}) => (
    <div className="mb-1 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 lg:mb-2">
        <div>
            <h1
                id="home-greeting"
                className="font-display text-[28px] leading-[1.05] text-content sm:text-[44px] lg:text-[52px]"
            >
                {greeting ?? (
                    <Skeleton className="my-[0.05em] h-[0.95em] w-[11ch] max-w-full" />
                )}
            </h1>
        </div>
        <div className="hidden lg:block">
            <YearGlance yearLogs={yearLogs} yearStats={yearStats} />
        </div>
    </div>
);

/** The landing's outline while the account itself is still loading. */
export const ReEntrySkeleton = () => (
    <div aria-busy className="flex flex-col gap-4 lg:gap-5">
        <Greeting
            greeting={undefined}
            yearLogs={undefined}
            yearStats={undefined}
        />
        <NowPlayingSkeleton />
        <Shelves shelves={undefined} />
    </div>
);

/**
 * The signed-in landing: a greeting, what's on the go, and the four shelves,
 * laid straight on the page rather than boxed together.
 */
const ReEntryPlate = ({
    username,
    displayName,
    isNew,
    playing,
    shelves,
    yearLogs,
    yearStats,
    trending,
    onUpdateLog,
}: ReEntryPlateProps) => (
    <section
        aria-labelledby="home-greeting"
        className="flex flex-col gap-4 lg:gap-5"
    >
        <Greeting
            greeting={
                isNew === undefined
                    ? undefined
                    : `${isNew ? "Welcome" : "Welcome back"}, ${displayName}`
            }
            yearLogs={yearLogs}
            yearStats={yearStats}
        />

        <NowPlaying
            playing={playing}
            username={username}
            shelves={shelves}
            trending={trending}
            onUpdateLog={onUpdateLog}
        />
        <Shelves username={username} shelves={shelves} />
    </section>
);

export default ReEntryPlate;
