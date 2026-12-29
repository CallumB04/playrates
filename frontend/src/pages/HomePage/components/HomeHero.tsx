import { useMemo, useRef, type ReactNode, type TouchEvent } from "react";
import { Link } from "react-router-dom";
import { Dices, Gamepad2, Pencil } from "lucide-react";
import type { GameLogWithGame } from "../../../api";
import GameCover from "../../../components/game/GameCover";
import PickNextButton from "../../../components/pickNext/PickNextButton";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import RatingBadge from "../../../components/ui/RatingBadge";
import Skeleton from "../../../components/ui/Skeleton";
import { useMyShelf } from "../../../hooks/queries/useGameLogs";
import { cn } from "../../../lib/cn";
import { formatCount, plural } from "../../../lib/format";
import { shelfPath } from "../../../lib/profilePaths";
import { artOfTheDay, HORIZON, toneFor, type HeroGame } from "../lib/heroArt";
import { useHeroCycle } from "../lib/useHeroCycle";
import HeroArt from "./HeroArt";

/** The foot of the art, where the words stand: the same height whatever is
 *  in it, so what's under it never moves. On a short screen it's as tall as
 *  its words. */
const HERO =
    "flex flex-col justify-end text-content tall:min-h-[424px] lg:tall:min-h-[372px]";
const TITLE = "font-display font-semibold text-balance";
const COVER =
    "aspect-3/4 w-[92px] shrink-0 min-[22.5rem]:w-[124px] lg:w-[200px]";
const WIDE = "w-full sm:w-auto sm:min-w-60";

/** The most to move between here: the rest are on the shelf. */
const SHOWN = 10;

/** A swipe across, rather than a scroll that wandered. */
const SWIPE_PX = 48;
/** The edge a phone keeps for its own way back. */
const EDGE_PX = 24;

const Hero = ({
    game,
    next,
    quiet = false,
    children,
    ...props
}: {
    game: HeroGame | undefined;
    next?: HeroGame;
    /** No game to show, so nothing to hold the room for one: the words
     *  start higher on a phone. */
    quiet?: boolean;
    children: ReactNode;
} & React.ComponentProps<"section">) => (
    <section
        aria-labelledby="home-hero"
        className={cn(
            HERO,
            quiet && "max-lg:tall:min-h-[248px]",
            toneFor(game) === "dark" && "dark"
        )}
        {...props}
    >
        <HeroArt
            game={game}
            next={next}
            className={cn(quiet ? "h-[474px]" : "h-[650px]", "lg:h-[620px]")}
        />
        {children}
    </section>
);

/** The games on the go: covers on a wide screen, dots on a phone, where
 *  a swipe moves between them too. */
const Switcher = ({
    games,
    at,
    more,
    moreTo,
    onOpen,
}: {
    games: { id: number; game: HeroGame }[];
    at: number;
    /** On the go beyond these, and the shelf that has them. */
    more: number;
    moreTo: string;
    onOpen: (id: number) => void;
}) => (
    <div className="order-1 col-span-2 flex justify-center lg:order-none lg:col-span-1 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:self-end">
        <ul
            aria-label="Games you’re playing"
            className="relative flex min-w-0 flex-wrap items-center justify-center lg:-m-1.5 lg:max-w-[424px] lg:[scrollbar-width:none] lg:flex-nowrap lg:justify-start lg:gap-3 lg:overflow-x-auto lg:p-1.5"
        >
            {games.map(({ id, game }, i) => {
                const open = i === at;
                return (
                    <li key={id} className="shrink-0">
                        <button
                            type="button"
                            aria-label={game.title}
                            aria-pressed={open}
                            onClick={() => onOpen(id)}
                            // Kept in sight along the row as it moves on,
                            // without moving the page.
                            ref={(el) => {
                                const row = el?.closest("ul");
                                if (!open || !el || !row) return;
                                const { offsetLeft: left, offsetWidth } = el;
                                if (left < row.scrollLeft) {
                                    row.scrollLeft = left - 6;
                                } else if (
                                    left + offsetWidth >
                                    row.scrollLeft + row.clientWidth
                                ) {
                                    row.scrollLeft =
                                        left +
                                        offsetWidth +
                                        6 -
                                        row.clientWidth;
                                }
                            }}
                            className={cn(
                                "group grid h-11 min-w-6 cursor-pointer place-items-center rounded-sm px-1 focus-visible:outline-2 focus-visible:outline-brand lg:h-auto lg:p-0 lg:focus-visible:outline-offset-2",
                                open && "lg:ring-3 lg:ring-brand"
                            )}
                        >
                            <span
                                className={cn(
                                    "h-1.5 rounded-full transition-[width] duration-300 lg:hidden",
                                    open
                                        ? "w-4 bg-brand-text"
                                        : "w-1.5 bg-content/60"
                                )}
                            />
                            <span className="hidden lg:block">
                                <GameCover
                                    coverUrl={game.coverUrl}
                                    title=""
                                    sizes="68px"
                                    className={cn(
                                        "aspect-3/4 w-[68px] rounded-sm transition-opacity",
                                        !open &&
                                            "opacity-70 group-hover:opacity-100"
                                    )}
                                />
                            </span>
                        </button>
                    </li>
                );
            })}
            {more > 0 && (
                <li className="shrink-0">
                    <Link
                        to={moreTo}
                        aria-label={`${formatCount(more)} more you’re playing`}
                        className="grid h-11 min-w-8 place-items-center rounded-sm px-1 font-mono text-label text-content tabular-nums hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand"
                    >
                        +{formatCount(more)}
                    </Link>
                </li>
            )}
        </ul>
    </div>
);

/** The game being played, over its own art, and the rest of what's on the
 *  go to move between. */
const Playing = ({
    logs,
    username,
    canPick,
    onUpdateLog,
}: {
    logs: (GameLogWithGame & { game: HeroGame })[];
    /** Something on the backlog, for the picker to pick from. */
    canPick: boolean;
    username: string;
    onUpdateLog: (log: GameLogWithGame) => void;
}) => {
    const hero = useRef<HTMLElement>(null);
    const shown = useMemo(() => logs.slice(0, SHOWN), [logs]);
    const ids = useMemo(() => shown.map((log) => log.id), [shown]);
    const { at, open, step } = useHeroCycle(hero, ids);
    const log = shown[at]!;
    const { game } = log;
    const next =
        shown.length > 1 ? shown[(at + 1) % shown.length]!.game : undefined;

    const from = useRef<{ x: number; y: number } | null>(null);
    const onTouchStart = ({ touches }: TouchEvent) => {
        const touch = touches[0];
        from.current =
            touches.length === 1 && touch && touch.clientX > EDGE_PX
                ? { x: touch.clientX, y: touch.clientY }
                : null;
    };
    const onTouchEnd = ({ changedTouches }: TouchEvent) => {
        const touch = changedTouches[0];
        if (!touch || !from.current) return;
        const x = touch.clientX - from.current.x;
        const y = touch.clientY - from.current.y;
        from.current = null;
        if (Math.abs(x) > SWIPE_PX && Math.abs(x) > Math.abs(y) * 1.5)
            step(x < 0 ? 1 : -1);
    };

    return (
        <Hero
            game={game}
            next={next}
            ref={hero}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
        >
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4 [--content-muted:var(--content-secondary)] lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:grid-rows-[1fr_auto] lg:gap-x-8">
                <Link
                    to={`/game/${game.id}`}
                    tabIndex={-1}
                    aria-hidden
                    className="lift lg:row-span-2"
                >
                    <GameCover
                        key={game.id}
                        coverUrl={game.coverUrl}
                        title=""
                        sizes="(min-width: 64rem) 200px, 124px"
                        priority
                        className={cn(
                            COVER,
                            "animate-page-in rounded-md shadow-[0_18px_44px_rgb(0_0_0/0.45)] lg:rounded-lg"
                        )}
                    />
                </Link>
                <div className="min-w-0 self-center lg:self-end">
                    <h2 id="home-hero">
                        <Link
                            to={`/game/${game.id}`}
                            className={cn(
                                TITLE,
                                // Room for a g's tail, which the clamp cuts.
                                "line-clamp-3 pb-[0.12em] text-section leading-tight hover:underline hover:decoration-2 hover:underline-offset-4 lg:text-title lg:leading-[1.1]"
                            )}
                        >
                            {game.title}
                        </Link>
                    </h2>
                    <p className="mt-1 flex h-7 items-center lg:mt-1.5 lg:h-8">
                        {log.rating === null ? (
                            <span className="text-body text-content-secondary">
                                Not rated yet
                            </span>
                        ) : (
                            <RatingBadge
                                value={log.rating}
                                size="review"
                                className="font-semibold"
                            />
                        )}
                    </p>
                </div>
                {/* Under the dots on a phone, whole width and one over the
                    other, where a thumb is. */}
                <div
                    className={cn(
                        "order-2 col-span-2 flex flex-col gap-2 sm:flex-row sm:*:flex-1 lg:order-none lg:col-span-1 lg:col-start-2 lg:mt-4 lg:*:flex-none",
                        logs.length === 1 && "mt-5"
                    )}
                >
                    <Button
                        size="lg"
                        onClick={() => onUpdateLog(log)}
                        className="w-full lg:w-52"
                    >
                        <Pencil size={17} aria-hidden />
                        Update
                    </Button>
                    {canPick && (
                        <PickNextButton>
                            {(pick) => (
                                <Button
                                    variant="outline"
                                    size="lg"
                                    onClick={pick}
                                    title="Pick another game"
                                    className="w-full lg:w-12 lg:px-0!"
                                >
                                    <Dices size={19} aria-hidden />
                                    <span className="lg:sr-only">
                                        Pick another game
                                    </span>
                                </Button>
                            )}
                        </PickNextButton>
                    )}
                </div>
                {logs.length > 1 && (
                    <Switcher
                        games={shown}
                        at={at}
                        more={logs.length - shown.length}
                        moreTo={shelfPath(username, "playing")}
                        onOpen={open}
                    />
                )}
            </div>
        </Hero>
    );
};

/** Nothing on the go: one thing to do about it. */
const Nothing = ({
    game,
    title,
    note,
    action,
}: {
    game: HeroGame | undefined;
    title: string;
    note?: string;
    action: ReactNode;
}) => (
    <Hero game={game} quiet>
        <h2
            id="home-hero"
            className={cn(
                TITLE,
                "text-[1.75rem] leading-tight lg:text-title lg:leading-tight"
            )}
        >
            {title}
        </h2>
        {note && (
            <p className="mt-1.5 text-body text-balance text-content-secondary">
                {note}
            </p>
        )}
        <div className="mt-5 lg:mb-1">{action}</div>
    </Hero>
);

/** How many of the backlog to find a picture among. */
const ARTS = 8;

const BacklogWaiting = ({ backlog }: { backlog: number }) => {
    const { data, isPending } = useMyShelf("backlog", {
        limit: ARTS,
        sort: "hype",
    });
    const game = useMemo(
        () => artOfTheDay((data?.data ?? []).flatMap((e) => e.game ?? [])),
        [data]
    );
    if (isPending) return <HeroSkeleton />;
    return (
        <Nothing
            game={dark(game)}
            title="You’re not playing anything"
            note={`${formatCount(backlog)} ${plural(backlog, "game")} waiting in your backlog`}
            action={
                <PickNextButton>
                    {(open) => (
                        <Button size="lg" onClick={open} className={WIDE}>
                            <Dices size={19} aria-hidden />
                            Pick my next game
                        </Button>
                    )}
                </PickNextButton>
            }
        />
    );
};

/** With nothing on the go the art is only for the mood, and its tone isn't
 *  known: these pictures aren't read. White words on dark hold on any. */
const dark = (game: HeroGame | undefined): HeroGame | undefined =>
    game && { ...game, artTone: "dark" };

/** The top's own outline while what's on the go loads. */
export const HeroSkeleton = () => (
    <div aria-busy className={HERO}>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-x-4 lg:gap-x-8">
            <Skeleton className={cn(COVER, "rounded-md! lg:row-span-2")} />
            <div className="self-center lg:self-end">
                <Skeleton className="h-6 w-4/5 max-w-md lg:h-11" />
                <Skeleton className="mt-3 h-5 w-16" />
            </div>
            <Skeleton className="col-span-2 mt-11 h-12 w-full lg:col-span-1 lg:mt-4 lg:w-52" />
        </div>
    </div>
);

/**
 * The top of Home: the game being played, filling the screen's width with
 * its art. With nothing on the go, the picker over a game from the
 * backlog; without a backlog either, the library.
 */
const HomeHero = ({
    playing,
    backlog,
    username,
    onUpdateLog,
}: {
    /** The games on the go, most recently touched first. Undefined while
     *  loading, and so is the count below. */
    playing: GameLogWithGame[] | undefined;
    backlog: number | undefined;
    username: string;
    onUpdateLog: (log: GameLogWithGame) => void;
}) => {
    const logs = useMemo(
        () =>
            playing?.filter(
                (log): log is GameLogWithGame & { game: HeroGame } => !!log.game
            ),
        [playing]
    );
    if (logs && logs.length > 0) {
        return (
            <Playing
                logs={logs}
                canPick={!!backlog}
                username={username}
                onUpdateLog={onUpdateLog}
            />
        );
    }
    // What it offers instead depends on the backlog.
    if (!logs || backlog === undefined) return <HeroSkeleton />;
    if (backlog > 0) return <BacklogWaiting backlog={backlog} />;
    return (
        <Nothing
            game={HORIZON}
            title="Start something new"
            action={
                <Link
                    to="/library"
                    className={buttonClass("primary", WIDE, "lg")}
                >
                    <Gamepad2 size={18} aria-hidden />
                    Browse the library
                </Link>
            }
        />
    );
};

export default HomeHero;
