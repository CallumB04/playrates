import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import { wrappedPath, wrappedYearAt } from "@playrates/shared";
import { buttonClass } from "../ui/buttonClass";
import { cardClass } from "../ui/cardClass";
import { useWrapped } from "../../hooks/queries/useWrapped";
import { useCycle } from "../../hooks/useCycle";
import ArtBackdrop from "../game/ArtBackdrop";
import Wordmark from "../ui/Wordmark";
import { cn } from "../../lib/cn";

interface WrappedCardProps {
    username: string;
    isOwner: boolean;
    /** Whether the viewer may see the profile; nothing is asked for if not. */
    canSee?: boolean;
    /** Home's one invitation, with a button to open it. The profile already has
     *  its own (the Gaming 25), so there it stays plain. */
    feature?: boolean;
}

/**
 * The way into someone's Wrapped, while the year's is offered (10 December
 * to 15 January) and only once there's a story to tell. The whole card is
 * the link.
 */
const WrappedCard = ({
    username,
    isOwner,
    canSee = true,
    feature = false,
}: WrappedCardProps) => {
    const year = wrappedYearAt(new Date());
    const { data: wrapped } = useWrapped(username, year, canSee);
    const arts = (wrapped?.played ?? [])
        .flatMap((g) => (g.coverUrl ? [g.coverUrl] : []))
        .slice(0, 8);
    const at = useCycle(arts.length, 7000);

    if (year === null || !canSee || !wrapped?.eligible) return null;

    return (
        <Link
            to={wrappedPath(username, year)}
            aria-label={`${isOwner ? "Your" : `${username}’s`} PlayRates Wrapped ${year}`}
            className={cardClass(
                "group relative isolate flex items-center gap-3.5 overflow-hidden px-4 py-5 lift hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:gap-5 sm:px-5",
                { padding: "none" }
            )}
        >
            {/* The year's games behind it, one fading into the next, as
                the story itself is lit. */}
            <ArtBackdrop url={arts[at]} fade="banner" slow />
            {/* One line, and the size of the space rather than the screen:
                it's a full row on home and a side column on a profile. */}
            <span className="@container min-w-0 flex-1">
                {isOwner ? (
                    <span
                        className={cn(
                            "flex font-display leading-none font-semibold tracking-[-0.02em] whitespace-nowrap text-content",
                            // Two lines on a phone, where the button takes
                            // half of one.
                            feature
                                ? "flex-col items-start gap-1.5 text-[1.375rem] sm:flex-row sm:items-center sm:gap-2 sm:text-2xl"
                                : "items-center gap-2 text-[clamp(1rem,7.4cqw,1.5rem)]"
                        )}
                    >
                        {/* Its letters the size of the words, on their
                            baseline. */}
                        <Wordmark className="h-[1.1em] translate-y-[0.07em]" />
                        <span>Wrapped {year}</span>
                    </span>
                ) : (
                    // Whose it is, in place of ours. A long name takes a
                    // line of its own.
                    <span className="flex flex-wrap gap-x-[0.3em] font-display text-[clamp(1rem,7.4cqw,1.25rem)] leading-tight font-semibold tracking-[-0.02em] text-content">
                        <span className="max-w-full truncate">
                            {username}’s
                        </span>
                        <span className="whitespace-nowrap">
                            Wrapped {year}
                        </span>
                    </span>
                )}
            </span>
            {feature ? (
                <span
                    className={buttonClass(
                        "secondary",
                        "pointer-events-none shrink-0"
                    )}
                >
                    {/* "Open" alone on a phone, beside a title in two
                        lines. */}
                    <span className="sm:hidden">Open</span>
                    <span className="max-sm:hidden">Open my Wrapped</span>
                    <ChevronRight
                        size={17}
                        aria-hidden
                        className="-mr-1 transition-transform group-hover:translate-x-0.5"
                    />
                </span>
            ) : (
                <ArrowRight
                    size={18}
                    aria-hidden
                    className="shrink-0 text-brand-text transition-transform group-hover:translate-x-0.5"
                />
            )}
        </Link>
    );
};

export default WrappedCard;
