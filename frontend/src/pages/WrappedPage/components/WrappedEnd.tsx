import { Link } from "react-router-dom";
import { ArrowRight, Share2 } from "lucide-react";
import { wrappedPath, type Wrapped } from "@playrates/shared";
import { useAuth } from "../../../contexts/AuthContext";
import { useAccountForm } from "../../../contexts/AccountFormContext";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import GameCover from "../../../components/game/GameCover";
import { formatCount, formatRating, plural } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";
import { wholeHours } from "../lib/slides";

interface WrappedEndProps {
    wrapped: Wrapped;
    isOwner: boolean;
    onShare: () => void;
}

/**
 * The year as the picture shows it, drawn here rather than fetched: the
 * drawn one took seconds to arrive, and Share fetches it when it's wanted.
 * Its art, the year, four figures and the top rated, on a story's shape.
 */
const YearCard = ({ wrapped: w }: { wrapped: Wrapped }) => {
    const top = w.topRated.slice(0, 5);
    const art = top[0]?.artUrl ?? top[0]?.coverUrl ?? null;
    const figures = [
        {
            label: plural(w.gamesLogged, "game", "games") + " played",
            value: formatCount(w.gamesLogged),
        },
        { label: "finished", value: formatCount(w.gamesFinished) },
        {
            label: "hours played",
            value:
                w.hoursPlayed > 0
                    ? formatCount(wholeHours(w.hoursPlayed))
                    : "–",
        },
        { label: "top genre", value: w.topGenre?.name ?? "–" },
    ];
    return (
        <div
            aria-hidden
            // Sized to its own width, as the picture is: from the screen's
            // height, its figures were cut short on a wide one.
            className="@container relative isolate flex aspect-9/16 h-[min(52dvh,520px)] w-auto shrink-0 flex-col justify-between self-center overflow-hidden rounded-lg bg-(--ink-950) p-[6%] text-white shadow-lifted ring-1 ring-white/10 sm:self-auto"
        >
            {art && (
                <img
                    src={art}
                    alt=""
                    className="absolute inset-0 -z-20 size-full object-cover opacity-60"
                />
            )}
            <span className="absolute inset-0 -z-10 bg-linear-to-b from-black/50 via-black/80 to-black/95" />
            <div className="flex flex-col gap-1">
                <span className="text-[5cqw] font-semibold opacity-90">
                    {w.username}’s year in games
                </span>
                <span className="font-display text-[26cqw] leading-[0.9] font-semibold tracking-[-0.05em]">
                    {w.year}
                </span>
            </div>
            <dl className="grid grid-cols-2 gap-[4%]">
                {figures.map(({ label, value }) => (
                    <div
                        key={label}
                        className="flex min-w-0 flex-col-reverse rounded-md bg-black/45 px-[10%] py-[8%] ring-1 ring-white/10"
                    >
                        <dt className="truncate text-[4.2cqw] opacity-70">
                            {label}
                        </dt>
                        <dd className="truncate font-display text-[7.5cqw] font-semibold">
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>
            {top.length > 0 && (
                <div className="flex flex-col gap-1.5">
                    <span className="text-[4.6cqw] font-semibold opacity-80">
                        Top rated
                    </span>
                    <ol className="grid grid-cols-5 gap-[3%]">
                        {top.map((game) => (
                            <li
                                key={game.id}
                                className="flex flex-col items-center gap-1"
                            >
                                <GameCover
                                    coverUrl={game.coverUrl}
                                    title=""
                                    sizes="60px"
                                    className="aspect-3/4 w-full rounded-xs"
                                />
                                <span className="font-mono text-[3.8cqw] text-brand-text">
                                    {formatRating(game.rating)}
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            <span className="flex items-center gap-1.5 text-[4.6cqw] font-bold">
                <img
                    src="/favicon.svg"
                    alt=""
                    className="size-[1.6em] rounded-[0.35em]"
                />
                PlayRates
                <span className="font-medium opacity-70">Wrapped {w.year}</span>
            </span>
        </div>
    );
};

/** The last slide: the year as a picture to post, and where to go next. */
const WrappedEnd = ({ wrapped: w, isOwner, onShare }: WrappedEndProps) => {
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const whose = isOwner ? "your" : `${w.username}’s`;

    return (
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
            <YearCard wrapped={w} />
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-2">
                    <h2 className="font-display text-[clamp(2.25rem,8vw,3.5rem)] leading-[0.95] font-semibold tracking-[-0.03em] text-content">
                        That was {whose} {w.year}
                    </h2>
                    {isOwner && (
                        <p className="text-body text-content-secondary sm:text-lg">
                            Thanks for using PlayRates this year.
                        </p>
                    )}
                </div>
                {/* The year in three figures, for anyone who skipped to
                    the end. */}
                <dl className="flex gap-8">
                    {[
                        { label: "Games", value: formatCount(w.gamesLogged) },
                        {
                            label: "Finished",
                            value: formatCount(w.gamesFinished),
                        },
                        {
                            label: "Hours",
                            value:
                                w.hoursPlayed > 0
                                    ? formatCount(wholeHours(w.hoursPlayed))
                                    : "–",
                        },
                    ].map(({ label, value }) => (
                        <div key={label} className="flex flex-col-reverse">
                            <dt className="text-label text-content-muted">
                                {label}
                            </dt>
                            <dd className="font-display text-figure-lg text-content tabular-nums">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
                <div className="flex flex-col gap-2.5 sm:w-64">
                    <Button size="touch" onClick={onShare} className="w-full">
                        <Share2 size={16} aria-hidden />
                        Share
                    </Button>
                    {!isOwner &&
                        (user ? (
                            <Link
                                to={wrappedPath(user.username, w.year)}
                                className={buttonClass(
                                    "secondary",
                                    "w-full",
                                    "touch"
                                )}
                            >
                                See your own {w.year}
                                <ArrowRight size={16} aria-hidden />
                            </Link>
                        ) : (
                            <Button
                                variant="secondary"
                                size="touch"
                                onClick={openSignup}
                                className="w-full"
                            >
                                Sign up to make yours
                                <ArrowRight size={16} aria-hidden />
                            </Button>
                        ))}
                    {/* Solid, as the buttons above it: a see-through one
                        didn't line up with them. */}
                    <Link
                        to={profilePath(w.username)}
                        className={buttonClass("secondary", "w-full", "touch")}
                    >
                        {isOwner
                            ? "Back to your profile"
                            : `See ${w.username}’s profile`}
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default WrappedEnd;
