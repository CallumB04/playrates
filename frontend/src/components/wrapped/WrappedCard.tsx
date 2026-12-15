import { Link } from "react-router-dom";
import { ArrowRight, Play } from "lucide-react";
import { igdbSized, wrappedPath, wrappedYearAt } from "@playrates/shared";
import { buttonClass } from "../ui/buttonClass";
import { cardClass } from "../ui/cardClass";
import { useWrapped } from "../../hooks/queries/useWrapped";
import { cn } from "../../lib/cn";

interface WrappedCardProps {
    username: string;
    isOwner: boolean;
    /** Whether the viewer may see the profile; nothing is asked for if not. */
    canSee?: boolean;
    /** Home's one invitation, in the feature tone. The profile already has
     *  its own (the Gaming 25), so there it stays plain. */
    feature?: boolean;
}

/**
 * The way into someone's Wrapped, while the year's is offered (10 December
 * to 15 January) and only once there's a story to tell. The year's most
 * played covers fanned at its side; the whole card is the link.
 */
const WrappedCard = ({
    username,
    isOwner,
    canSee = true,
    feature = false,
}: WrappedCardProps) => {
    const year = wrappedYearAt(new Date());
    const { data: wrapped } = useWrapped(username, year, canSee);

    if (year === null || !canSee || !wrapped?.eligible) return null;
    const covers = wrapped.played
        .flatMap((g) => (g.coverUrl ? [g.coverUrl] : []))
        .slice(0, 4);

    return (
        <Link
            to={wrappedPath(username, year)}
            className={cardClass(
                "group relative isolate flex flex-wrap items-center gap-x-5 gap-y-4 overflow-hidden p-4 lift hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-5",
                { padding: "none", tone: feature ? "feature" : "default" }
            )}
        >
            <span className="flex min-w-48 flex-1 flex-col gap-3">
                {/* A story's progress, drawn small: says "slides" before
                    a word is read. */}
                <span aria-hidden className="flex max-w-40 gap-1">
                    {[0, 1, 2, 3, 4].map((i) => (
                        <span
                            key={i}
                            className={cn(
                                "h-[3px] flex-1 rounded-full",
                                i < 2 ? "bg-content" : "bg-content/20"
                            )}
                        />
                    ))}
                </span>
                <span className="font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-content sm:text-[28px]">
                    {isOwner ? "Your" : `${username}’s`} PlayRates Wrapped{" "}
                    {year}
                </span>
            </span>
            {covers.length > 0 && (
                // Dealt like cards, each a little further round: the year's
                // games in a hand.
                <span aria-hidden className="flex shrink-0 items-center pr-1">
                    {covers.map((url, i) => (
                        <img
                            key={url}
                            src={igdbSized(url, "cover_big")}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className={cn(
                                "aspect-3/4 w-12 rounded-xs bg-surface-sunken object-cover shadow-plate ring-1 ring-content/10 transition-transform duration-300 sm:w-14",
                                i > 0 && "-ml-5 sm:-ml-6",
                                [
                                    "-rotate-6",
                                    "-rotate-2",
                                    "rotate-2",
                                    "rotate-6",
                                ][i],
                                "group-hover:-translate-y-0.5"
                            )}
                        />
                    ))}
                </span>
            )}
            {feature ? (
                <span
                    className={buttonClass(
                        "primary",
                        "pointer-events-none w-full sm:w-auto",
                        "touch"
                    )}
                >
                    <Play size={16} aria-hidden className="fill-current" />
                    Play it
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
