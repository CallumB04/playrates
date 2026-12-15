import type { ReactNode } from "react";
import type {
    Wrapped,
    WrappedGame,
    WrappedPlayed,
    WrappedRated,
} from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import RatingBadge from "../../../components/ui/RatingBadge";
import Tag from "../../../components/ui/Tag";
import { cn } from "../../../lib/cn";
import {
    formatCount,
    formatCountOf,
    formatRating,
    plural,
} from "../../../lib/format";
import {
    dayOf,
    gamesFor,
    lowRated,
    monthName,
    wholeHours,
    type SlideKind,
} from "../lib/slides";

/** What the slide is about, above the figure that answers it. */
const Topic = ({ children }: { children: ReactNode }) => (
    <h2 className="text-lg font-medium text-content-secondary sm:text-section">
        {children}
    </h2>
);

/** One number, as big as the screen allows. Sized to the viewport's
 *  width so a phone at 200% zoom still fits "1,284" on a line. */
const Figure = ({
    value,
    unit,
    small,
}: {
    value: string;
    unit?: string;
    /** Two to a slide, so both fit a phone with room for the covers. */
    small?: boolean;
}) => (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
            className={cn(
                "font-display leading-[0.85] font-semibold tracking-[-0.05em] text-content tabular-nums",
                small
                    ? "text-[clamp(3.5rem,17vw,7.5rem)]"
                    : "text-[clamp(4.5rem,24vw,10rem)]"
            )}
        >
            {value}
        </span>
        {unit && (
            <span className="font-display text-section text-content-secondary">
                {unit}
            </span>
        )}
    </p>
);

/** A name in a number's place: a month, a console, a genre. */
const Word = ({ children }: { children: ReactNode }) => (
    <p className="font-display text-[clamp(2.5rem,12vw,6.5rem)] leading-[0.95] font-semibold tracking-[-0.04em] [overflow-wrap:anywhere] text-content">
        {children}
    </p>
);

const Caption = ({ children }: { children: ReactNode }) => (
    <p className="max-w-[34ch] text-body text-content-secondary sm:text-lg">
        {children}
    </p>
);

const Column = ({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) => (
    <div className={cn("flex flex-col gap-4 sm:gap-6", className)}>
        {children}
    </div>
);

const Months = ({ months, busiest }: { months: number[]; busiest: number }) => {
    const most = Math.max(...months);
    return (
        <ol
            aria-label="Games played each month"
            className="grid h-36 grid-cols-12 gap-1 sm:h-52 sm:gap-2.5"
        >
            {months.map((count, i) => {
                const month = i + 1;
                const top = month === busiest;
                return (
                    <li key={month} className="flex flex-col gap-2">
                        <span aria-hidden className="flex flex-1 items-end">
                            <span
                                className={cn(
                                    "block w-full origin-bottom animate-bar-rise rounded-t-xs",
                                    top ? "wrapped-accent" : "bg-content/15"
                                )}
                                style={{
                                    // A sliver for an empty month, so the
                                    // year still reads as twelve.
                                    height: `${count > 0 ? Math.max((count / most) * 100, 6) : 2}%`,
                                    animationDelay: `${i * 45}ms`,
                                }}
                            />
                        </span>
                        <span
                            aria-hidden
                            className={cn(
                                "text-center font-mono text-label-sm",
                                top
                                    ? "font-semibold text-content"
                                    : "text-content-muted"
                            )}
                        >
                            {monthName(month).charAt(0)}
                        </span>
                        <span className="sr-only">
                            {monthName(month)}: {formatCountOf(count, "game")}
                            {top && ", the busiest"}
                        </span>
                    </li>
                );
            })}
        </ol>
    );
};

const Cover = ({
    game,
    className,
}: {
    game: WrappedGame;
    className?: string;
}) => (
    <GameCover
        coverUrl={game.coverUrl}
        // The title is written beside it, so it isn't read twice.
        title=""
        sizes="220px"
        className={cn(
            "aspect-3/4 rounded-md shadow-lifted ring-1 ring-content/10",
            className
        )}
    />
);

/** What's under a game in a row: its hours, else its rating. */
const gameNote = (game: WrappedPlayed): string | null => {
    if (game.hours !== null && game.hours > 0) {
        const hours = wholeHours(game.hours);
        return hours === 0 ? "Under an hour" : formatCountOf(hours, "hour");
    }
    return game.rating !== null
        ? `Rated ${formatRating(game.rating)}/10`
        : null;
};

/** How many a row shows: three to a row on a phone, five from sm. */
const ROW = 5;

/**
 * The games behind a slide's answer, most played first: the adventure games
 * under "Adventure", February's under "February". Three on a phone, where
 * covers any smaller can't be told apart.
 */
const GameRow = ({
    label,
    games,
}: {
    label: string;
    games: WrappedPlayed[];
}) => {
    if (games.length === 0) return null;
    return (
        <div className="flex flex-col gap-3">
            <h3 className="text-body-sm font-semibold text-content-secondary">
                {label}
            </h3>
            <ol className="grid max-w-2xl grid-cols-3 gap-3 sm:grid-cols-5 sm:gap-4">
                {games.slice(0, ROW).map((game, i) => {
                    const note = gameNote(game);
                    return (
                        <li
                            key={game.id}
                            className={cn(
                                "flex min-w-0 flex-col gap-1.5",
                                i >= 3 && "hidden sm:flex"
                            )}
                        >
                            <Cover game={game} className="w-full rounded-sm" />
                            <span className="line-clamp-2 text-label font-semibold text-content">
                                {game.title}
                            </span>
                            {note && (
                                <span className="font-mono text-label-sm text-content-muted tabular-nums">
                                    {note}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </div>
    );
};

/** The first game's start, or its finish where no start was logged. */
const firstWhen = (w: Wrapped): string | null => {
    const { startedOn, finishedOn } = w.firstFinished!;
    if (startedOn) return `Started ${dayOf(startedOn, w.year)}`;
    return finishedOn ? `Finished ${dayOf(finishedOn, w.year)}` : null;
};

/** Ranked games with their ratings, the first set biggest. */
const RatedList = ({ games }: { games: WrappedRated[] }) => (
    <ol className="flex max-w-lg flex-col gap-2.5 sm:gap-3">
        {games.map((game, i) => (
            <li key={game.id} className="flex items-center gap-3 sm:gap-4">
                <span className="w-5 shrink-0 font-display text-figure-row text-content-muted tabular-nums">
                    {i + 1}
                </span>
                <Cover
                    game={game}
                    className={cn(
                        "shrink-0 rounded-xs",
                        i === 0 ? "w-16 sm:w-20" : "w-11 sm:w-14"
                    )}
                />
                <span
                    className={cn(
                        "min-w-0 flex-1 font-semibold text-content",
                        i === 0
                            ? "line-clamp-2 font-display text-section"
                            : "truncate text-body"
                    )}
                >
                    {game.title}
                </span>
                <RatingBadge
                    value={game.rating}
                    size="row"
                    className="shrink-0"
                />
            </li>
        ))}
    </ol>
);

interface SlideProps {
    kind: Exclude<SlideKind, "end">;
    wrapped: Wrapped;
    isOwner: boolean;
}

/** One slide of the story, the end aside: one thing about the year. */
const Slide = ({ kind, wrapped: w, isOwner }: SlideProps) => {
    switch (kind) {
        case "intro":
            return (
                <Column>
                    <h2 className="flex flex-col gap-3">
                        <span className="text-lg font-medium text-content-secondary sm:text-section">
                            {isOwner ? "Your" : `${w.username}’s`} PlayRates
                            Wrapped
                        </span>{" "}
                        <span className="font-display text-[clamp(4.5rem,24vw,11rem)] leading-[0.85] font-semibold tracking-[-0.05em] text-content tabular-nums">
                            {w.year}
                        </span>
                    </h2>
                    <Caption>Tap or press → to begin.</Caption>
                </Column>
            );
        case "games": {
            const hours = wholeHours(w.hoursPlayed);
            const said = [
                w.gamesFinished > 0 &&
                    `${formatCount(w.gamesFinished)} finished.`,
                w.hoursBeat !== null &&
                    `More hours than ${w.hoursBeat}% of members.`,
            ].filter(Boolean);
            return (
                <Column>
                    <Topic>Played</Topic>
                    <div className="flex flex-wrap items-baseline gap-x-10 gap-y-2">
                        <Figure
                            small
                            value={formatCount(w.gamesLogged)}
                            unit={plural(w.gamesLogged, "game")}
                        />
                        {hours > 0 && (
                            <Figure
                                small
                                value={formatCount(hours)}
                                unit={plural(hours, "hour")}
                            />
                        )}
                    </div>
                    {said.length > 0 && <Caption>{said.join(" ")}</Caption>}
                    <GameRow
                        label={
                            hours > 0
                                ? "Where the hours went"
                                : "Finished this year"
                        }
                        games={gamesFor("games", w)}
                    />
                </Column>
            );
        }
        case "month": {
            const month = w.busiestMonth!;
            return (
                <Column>
                    <Topic>Busiest month</Topic>
                    <Word>{monthName(month)}</Word>
                    <Caption>
                        {formatCountOf(w.months[month - 1], "game")} played
                    </Caption>
                    <Months months={w.months} busiest={month} />
                    <GameRow
                        label={`Played in ${monthName(month)}`}
                        games={gamesFor("month", w)}
                    />
                </Column>
            );
        }
        case "platform":
        case "genre": {
            const top = kind === "platform" ? w.topPlatform! : w.topGenre!;
            return (
                <Column>
                    <Topic>
                        {kind === "platform"
                            ? "Played most on"
                            : "Most played genre"}
                    </Topic>
                    <Word>{top.name}</Word>
                    <Caption>{formatCountOf(top.games, "game")}</Caption>
                    <GameRow label="Most played" games={gamesFor(kind, w)} />
                </Column>
            );
        }
        case "longest": {
            const game = w.longest!;
            const hours = wholeHours(game.hours);
            return (
                <Column className="sm:flex-row sm:items-end sm:gap-10">
                    <Cover game={game} className="w-[min(44vw,220px)]" />
                    <Column>
                        <Topic>Longest game</Topic>
                        <p className="font-display text-section text-content">
                            {game.title}
                        </p>
                        <Figure
                            value={formatCount(hours)}
                            unit={plural(hours, "hour")}
                        />
                    </Column>
                </Column>
            );
        }
        case "finished":
            return (
                <Column>
                    <Topic>First and last finished</Topic>
                    <ol className="grid max-w-md grid-cols-2 gap-4 sm:gap-6">
                        {[
                            {
                                label: "First",
                                game: w.firstFinished!,
                                when: firstWhen(w),
                            },
                            {
                                label: "Last",
                                game: w.lastFinished!,
                                when: w.lastFinished!.finishedOn
                                    ? `Finished ${dayOf(w.lastFinished!.finishedOn, w.year)}`
                                    : null,
                            },
                        ].map(({ label, game, when }) => (
                            <li key={label} className="flex flex-col gap-2.5">
                                <Tag tone="neutral">{label}</Tag>
                                <Cover game={game} className="w-full" />
                                <p className="flex flex-col gap-0.5">
                                    <span className="line-clamp-2 text-body-sm font-semibold text-content">
                                        {game.title}
                                    </span>
                                    {when && (
                                        <span className="font-mono text-label-sm text-content-muted">
                                            {when}
                                        </span>
                                    )}
                                </p>
                            </li>
                        ))}
                    </ol>
                </Column>
            );
        case "topRated":
            return (
                <Column>
                    <Topic>Rated highest</Topic>
                    <RatedList games={w.topRated} />
                </Column>
            );
        case "lowRated":
            return (
                <Column>
                    <Topic>Rated lowest</Topic>
                    <RatedList games={lowRated(w)} />
                </Column>
            );
    }
};

export default Slide;
