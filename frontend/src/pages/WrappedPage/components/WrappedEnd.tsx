import { Link } from "react-router-dom";
import { ArrowRight, Share2 } from "lucide-react";
import { wrappedPath, wrappedStats, type Wrapped } from "@playrates/shared";
import { useAuth } from "../../../contexts/AuthContext";
import { useAccountForm } from "../../../contexts/AccountFormContext";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import GameCover from "../../../components/game/GameCover";
import Toggle from "../../../components/ui/Toggle";
import Wordmark from "../../../components/ui/Wordmark";
import { cn } from "../../../lib/cn";
import { formatCount, formatRating } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";
import { wholeHours } from "../lib/slides";

interface WrappedEndProps {
    wrapped: Wrapped;
    avatarUrl?: string | null;
    isOwner: boolean;
    onShare: () => void;
    /** Lets others see it, or stops them. */
    onShared: (shared: boolean) => void;
}

/** The picture's own pixels (it's 1080 wide) as a share of this card's
 *  width, so every size and gap scales with it. */
const px = (n: number) => `${((n / 1080) * 100).toFixed(3)}cqw`;

/**
 * The story picture drawn here, to its measurements in wrapped.image.ts,
 * rather than fetched: the drawn one took seconds to arrive, and Share
 * fetches it when it's wanted. The picture is dark whatever the theme, so
 * this is too.
 */
const YearCard = ({
    wrapped: w,
    avatarUrl,
}: {
    wrapped: Wrapped;
    avatarUrl?: string | null;
}) => {
    const stats = wrappedStats(w);
    const top = w.topRated;
    const art = top[0]?.artUrl ?? top[0]?.coverUrl ?? null;
    return (
        <div
            aria-hidden
            // Sized to its own width, as the picture is: from the screen's
            // height, its figures were cut short on a wide one.
            className="@container relative isolate aspect-9/16 h-full w-auto shrink-0 overflow-hidden rounded-lg bg-(--ink-950) text-(--ink-50) shadow-lifted ring-1 ring-white/10 sm:h-[min(62dvh,600px)]"
        >
            {art && (
                <img
                    src={art}
                    alt=""
                    className="absolute inset-0 -z-20 size-full object-cover opacity-60"
                />
            )}
            <span className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(15_14_18/0.55)_0%,rgb(15_14_18/0.85)_35%,rgb(15_14_18/0.96)_100%)]" />
            <div
                className="absolute flex flex-col justify-between"
                style={{
                    left: px(80),
                    right: px(80),
                    top: px(110),
                    bottom: px(100),
                }}
            >
                <div className="flex flex-col" style={{ gap: px(24) }}>
                    <div className="flex items-center" style={{ gap: px(20) }}>
                        {avatarUrl ? (
                            <img
                                src={avatarUrl}
                                alt=""
                                className="aspect-square shrink-0 rounded-full object-cover"
                                style={{ width: px(76) }}
                            />
                        ) : (
                            <span
                                className="grid aspect-square shrink-0 place-items-center rounded-full bg-(--ink-800) font-bold"
                                style={{ width: px(76), fontSize: px(34) }}
                            >
                                {w.username.charAt(0).toUpperCase()}
                            </span>
                        )}
                        <span
                            className="truncate font-bold"
                            style={{ fontSize: px(40) }}
                        >
                            {w.username}’s year in games
                        </span>
                    </div>
                    <span
                        className="font-display font-bold"
                        style={{
                            fontSize: px(260),
                            lineHeight: 0.9,
                            letterSpacing: "-0.03em",
                        }}
                    >
                        {w.year}
                    </span>
                </div>
                {/* A grid, not a row that wraps: two tiles and their gap
                    fill the width exactly, and a browser rounding up a
                    fraction of a pixel stacked them one to a row. */}
                <dl className="grid grid-cols-2" style={{ gap: px(20) }}>
                    {stats.map((s, i) => (
                        <div
                            key={s.key}
                            className={cn(
                                "flex flex-col-reverse border border-white/8 bg-[rgb(15_14_18/0.62)]",
                                // An odd one out takes a row of its own.
                                i === stats.length - 1 &&
                                    stats.length % 2 === 1 &&
                                    "col-span-2"
                            )}
                            style={{
                                gap: px(6),
                                padding: `${px(28)} ${px(32)}`,
                                borderRadius: px(18),
                            }}
                        >
                            <dt
                                className="truncate font-medium text-(--ink-400)"
                                style={{ fontSize: px(28) }}
                            >
                                {s.label}
                            </dt>
                            <dd
                                className="truncate font-extrabold"
                                style={{
                                    fontSize: px(s.value.length > 12 ? 46 : 60),
                                    lineHeight: 1,
                                    letterSpacing: "-0.025em",
                                }}
                            >
                                {s.value}
                            </dd>
                        </div>
                    ))}
                </dl>
                {top.length > 0 ? (
                    <div className="flex flex-col" style={{ gap: px(20) }}>
                        <span
                            className="font-bold text-(--ink-300)"
                            style={{ fontSize: px(30) }}
                        >
                            Top rated
                        </span>
                        <ol className="flex" style={{ gap: px(16) }}>
                            {top.map((game) => (
                                <li
                                    key={game.id}
                                    className="flex flex-col items-center"
                                    style={{ gap: px(10), width: px(170) }}
                                >
                                    <span
                                        className="block w-full overflow-hidden shadow-lifted"
                                        style={{ borderRadius: px(10) }}
                                    >
                                        <GameCover
                                            coverUrl={game.coverUrl}
                                            title=""
                                            sizes="80px"
                                            className="aspect-170/227 w-full"
                                        />
                                    </span>
                                    <span
                                        className="flex items-baseline font-mono font-semibold"
                                        style={{
                                            fontSize: px(32),
                                            lineHeight: 1,
                                            letterSpacing: "-0.03em",
                                        }}
                                    >
                                        <span className="text-(--iris-400)">
                                            {formatRating(game.rating)}
                                        </span>
                                        <span
                                            className="font-medium text-(--ink-400)"
                                            style={{ fontSize: "0.72em" }}
                                        >
                                            /10
                                        </span>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    </div>
                ) : (
                    <span />
                )}
                <span className="flex items-center" style={{ gap: px(14) }}>
                    <span className="flex" style={{ width: px(282) }}>
                        <Wordmark
                            onMedia
                            drawn
                            // Once the card has slid in.
                            className="h-auto w-full logo-draw-once [--logo-draw-after:0.25s]"
                        />
                    </span>
                    <span
                        className="relative font-medium text-(--ink-400)"
                        // Onto the wordmark's baseline.
                        style={{ fontSize: px(29), top: px(5) }}
                    >
                        Wrapped {w.year}
                    </span>
                </span>
            </div>
        </div>
    );
};

/** The last slide: the year as a picture to post, and where to go next. */
const WrappedEnd = ({
    wrapped: w,
    avatarUrl,
    isOwner,
    onShare,
    onShared,
}: WrappedEndProps) => {
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const whose = isOwner ? "your" : `${w.username}’s`;

    return (
        <div className="flex gap-5 max-sm:h-full max-sm:flex-col sm:items-center sm:gap-10">
            {/* On a phone the card takes the height the rest leaves, so the
                whole slide is one screen. */}
            <div className="flex justify-center max-sm:min-h-0 max-sm:flex-1 sm:shrink-0">
                <YearCard wrapped={w} avatarUrl={avatarUrl} />
            </div>
            <div className="flex flex-col gap-4 sm:gap-5">
                <div className="flex flex-col gap-1.5 max-sm:text-center sm:gap-2">
                    <h2 className="font-display text-title font-semibold text-content sm:text-[clamp(2.25rem,8vw,3.5rem)] sm:leading-[0.95] sm:tracking-[-0.03em]">
                        That was {whose} {w.year}
                    </h2>
                    {isOwner && (
                        <p className="text-body-sm text-content-secondary max-sm:text-balance sm:text-lg max-sm:[@media(height<45rem)]:hidden">
                            Thank you for using PlayRates this year. See you in{" "}
                            {w.year + 1}.
                        </p>
                    )}
                </div>
                {/* The year in three figures, for anyone who skipped to
                    the end. A phone has them on the card alone, which a
                    screen reader doesn't read. */}
                <dl className="flex gap-8 max-sm:sr-only">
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
                {/* An API older than the switch doesn't say. */}
                {isOwner && w.shared !== undefined && (
                    <Toggle
                        checked={w.shared}
                        onChange={onShared}
                        label="Let others see my Wrapped"
                        className="max-sm:self-center"
                    />
                )}
                <div className="grid gap-2.5 sm:w-96 sm:grid-cols-2">
                    {!isOwner &&
                        (user ? (
                            <Link
                                to={wrappedPath(user.username, w.year)}
                                className={buttonClass(
                                    "primary",
                                    "col-span-full",
                                    "touch"
                                )}
                            >
                                See your own {w.year}
                                <ArrowRight size={16} aria-hidden />
                            </Link>
                        ) : (
                            <Button
                                size="touch"
                                onClick={openSignup}
                                className="col-span-full"
                            >
                                Sign up to make yours
                                <ArrowRight size={16} aria-hidden />
                            </Button>
                        ))}
                    <Button
                        variant={isOwner ? "primary" : "secondary"}
                        size="touch"
                        onClick={onShare}
                    >
                        <Share2 size={16} aria-hidden />
                        Share
                    </Button>
                    {/* Solid, as the button beside it: a see-through one
                        didn't line up with it. */}
                    <Link
                        to={profilePath(w.username)}
                        className={buttonClass(
                            "secondary",
                            "min-w-0 px-2! whitespace-nowrap",
                            "touch"
                        )}
                    >
                        {isOwner ? "Back to your profile" : "See their profile"}
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default WrappedEnd;
