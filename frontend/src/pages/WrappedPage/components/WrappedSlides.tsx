import type { ReactNode } from "react";
import { ArrowRight, Crown, ThumbsDown } from "lucide-react";
import type {
    Wrapped,
    WrappedFinished,
    WrappedGame,
    WrappedPlayed,
    WrappedRated,
} from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import Button from "../../../components/ui/Button";
import RatingBadge from "../../../components/ui/RatingBadge";
import { cn } from "../../../lib/cn";
import {
    formatCount,
    formatCountOf,
    formatRating,
    plural,
} from "../../../lib/format";
import {
    dayOf,
    firstAndLast,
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
                    ? "text-[clamp(3.25rem,15vw,6.5rem)]"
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
            // What the words and the covers leave of the screen, so the slide
            // doesn't scroll.
            className="grid h-[clamp(5.5rem,100dvh-34rem,9rem)] grid-cols-12 gap-1 sm:h-[clamp(5.5rem,100dvh-44.5rem,13rem)] sm:gap-2.5"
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
                                    top ? "bg-brand" : "bg-content/15"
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
    const shown = games.slice(0, ROW);
    // Each game's hours against the most-played one's, as a bar under it,
    // so the gap between them shows as well as reads.
    const most = Math.max(0, ...shown.map((g) => g.hours ?? 0));
    return (
        <div className="flex flex-col gap-3">
            <h3 className="text-body-sm font-semibold text-content-secondary">
                {label}
            </h3>
            {/* Columns of one width whatever the count, so one game or
                five sit the same size. */}
            <ol className="grid max-w-2xl grid-cols-3 gap-3 sm:grid-cols-5 sm:gap-4">
                {shown.map((game, i) => {
                    const note = gameNote(game);
                    const share =
                        most > 0 && game.hours !== null && game.hours > 0
                            ? Math.max(game.hours / most, 0.04)
                            : null;
                    return (
                        <li
                            key={game.id}
                            className={cn(
                                "flex min-w-0 flex-col gap-1.5",
                                i >= 3 && "hidden sm:flex"
                            )}
                        >
                            <Cover game={game} className="w-full rounded-sm" />
                            {/* One line each, so the hours under them line
                                up across the row. */}
                            <span
                                title={game.title}
                                className="truncate text-label font-semibold text-content"
                            >
                                {game.title}
                            </span>
                            {share !== null && (
                                <span
                                    aria-hidden
                                    className="h-1 w-full overflow-hidden rounded-xs bg-content/10"
                                >
                                    <span
                                        className="block h-full origin-left animate-bar-rise rounded-xs bg-brand"
                                        style={{
                                            width: `${share * 100}%`,
                                            animationDelay: `${i * 60}ms`,
                                        }}
                                    />
                                </span>
                            )}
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

/** When a game on the timeline began, or ended where it's read by its
 *  finish and has no start. */
const whenOf = (
    game: WrappedFinished,
    by: "started" | "finished",
    year: number
): string | null =>
    by === "started" || game.startedOn
        ? game.startedOn
            ? `Started ${dayOf(game.startedOn, year)}`
            : null
        : game.finishedOn
          ? `Finished ${dayOf(game.finishedOn, year)}`
          : null;

/** The mark on the first cover, as Gaming 25 crowns its favourite: gold
 *  with a crown for the best, red with a thumb down for the worst. */
const Medal = ({ worst }: { worst: boolean }) => {
    const Icon = worst ? ThumbsDown : Crown;
    return (
        <span
            aria-hidden
            className={cn(
                "absolute top-0 left-1/2 grid size-7 -translate-x-1/2 place-items-center rounded-full shadow-solid sm:size-8",
                worst
                    ? "bg-danger text-white"
                    : "bg-medal-gold text-surface-raised"
            )}
        >
            <Icon size={15} strokeWidth={2.5} />
        </span>
    );
};

/** Ranked games with their ratings: the first large and marked, the
 *  rest listed beside it, under it on a phone, so five fit any screen. */
const RatedList = ({
    games,
    worst = false,
}: {
    games: WrappedRated[];
    worst?: boolean;
}) => {
    const [first, ...rest] = games;
    if (!first) return null;
    return (
        <ol className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center sm:gap-10">
            <li className="flex items-end gap-4 sm:flex-col sm:items-start sm:gap-3">
                <span className="relative shrink-0 pt-3">
                    <Cover game={first} className="w-28 rounded-sm sm:w-44" />
                    <Medal worst={worst} />
                </span>
                <span className="flex min-w-0 flex-col gap-1.5 sm:max-w-44">
                    <span className="line-clamp-2 font-display text-section font-semibold text-content">
                        {first.title}
                    </span>
                    <RatingBadge value={first.rating} size="row" />
                </span>
            </li>
            {rest.length > 0 && (
                <li>
                    <ol start={2} className="flex flex-col gap-2.5 sm:gap-3">
                        {rest.map((game, i) => (
                            <li
                                key={game.id}
                                className="flex items-center gap-3 sm:gap-4"
                            >
                                <span className="w-4 shrink-0 font-display text-figure-row text-content-muted tabular-nums">
                                    {i + 2}
                                </span>
                                <Cover
                                    game={game}
                                    className="w-12 shrink-0 rounded-xs sm:w-14"
                                />
                                <span className="min-w-0 flex-1 truncate text-body font-semibold text-content">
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
                </li>
            )}
        </ol>
    );
};

interface SlideProps {
    kind: Exclude<SlideKind, "end">;
    wrapped: Wrapped;
    isOwner: boolean;
    /** The first slide's way in: a button, plainer than "tap to begin". */
    onBegin?: () => void;
}

/** One slide of the story, the end aside: one thing about the year. */
const Slide = ({ kind, wrapped: w, isOwner, onBegin }: SlideProps) => {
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
                    {onBegin && (
                        <Button
                            size="touch"
                            onClick={onBegin}
                            className="w-full sm:w-auto sm:self-start"
                        >
                            {isOwner
                                ? "View my Wrapped"
                                : `View ${w.username}’s Wrapped`}
                            <ArrowRight size={16} aria-hidden />
                        </Button>
                    )}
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
                    {/* Apart enough to read as two figures, not one long
                        number. */}
                    <div className="flex flex-wrap items-baseline gap-x-12 gap-y-4 sm:gap-x-16">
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
                        {/* Most hours logged in the year, finished or not:
                            "longest" read as the longest to finish. */}
                        <Topic>
                            {isOwner
                                ? "The game you played most"
                                : `The game ${w.username} played most`}
                        </Topic>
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
        case "finished": {
            const { first, last, by } = firstAndLast(w)!;
            const ends = [
                {
                    label: "First",
                    game: first,
                    when: whenOf(first, by, w.year),
                },
                {
                    label: "Last",
                    game: last,
                    // The last read by its finish, where that's the rule.
                    when:
                        by === "finished" && last.finishedOn
                            ? `Finished ${dayOf(last.finishedOn, w.year)}`
                            : whenOf(last, by, w.year),
                },
            ];
            return (
                <Column>
                    <Topic>
                        {by === "started"
                            ? "First and last started"
                            : "First and last finished"}
                    </Topic>
                    {/* The year as a line between them: a dot at each end
                        with its date, the first on the left, the last on
                        the right, as a calendar reads. */}
                    <div className="flex max-w-2xl flex-col gap-5 sm:gap-6">
                        <div aria-hidden className="relative flex items-center">
                            <span className="size-3 shrink-0 rounded-full bg-content ring-4 ring-content/15" />
                            <span className="h-0.5 flex-1 bg-linear-to-r from-content/40 to-brand" />
                            <span className="size-3 shrink-0 rounded-full bg-brand ring-4 ring-brand/25" />
                        </div>
                        <ol className="grid grid-cols-2 gap-6 sm:gap-16">
                            {ends.map(({ label, game, when }, i) => (
                                <li
                                    key={label}
                                    className={cn(
                                        "flex min-w-0 flex-col gap-3",
                                        i === 1 && "items-end text-right"
                                    )}
                                >
                                    {/* Two lines' room either side, so both
                                        covers start level when one date
                                        wraps. */}
                                    <p className="flex min-h-14 flex-col gap-0.5 sm:min-h-0">
                                        <span className="text-body-sm font-semibold text-content-secondary">
                                            {label}
                                        </span>
                                        {when && (
                                            <span className="font-mono text-body-sm text-content sm:text-body">
                                                {when}
                                            </span>
                                        )}
                                    </p>
                                    <Cover
                                        game={game}
                                        className="w-full max-w-[220px]"
                                    />
                                    <span
                                        title={game.title}
                                        className="w-full max-w-[220px] truncate font-display text-body font-semibold text-content sm:text-section"
                                    >
                                        {game.title}
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </Column>
            );
        }
        case "topRated":
            return (
                <Column>
                    <Topic>
                        {isOwner ? "Your" : `${w.username}’s`} favourite games
                        of {w.year}
                    </Topic>
                    <RatedList games={w.topRated} />
                </Column>
            );
        case "lowRated":
            return (
                <Column>
                    <Topic>
                        {isOwner ? "Your" : `${w.username}’s`} least favourite
                        games of {w.year}
                    </Topic>
                    <RatedList games={lowRated(w)} worst />
                </Column>
            );
    }
};

export default Slide;
