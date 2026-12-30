import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { igdbSized, wrappedPath, wrappedYearAt } from "@playrates/shared";
import { buttonClass } from "../ui/buttonClass";
import { cardClass } from "../ui/cardClass";
import { useWrapped } from "../../hooks/queries/useWrapped";
import Wordmark from "../ui/Wordmark";
import { cn } from "../../lib/cn";

interface WrappedCardProps {
    username: string;
    isOwner: boolean;
    /** Whether the viewer may see the profile; nothing is asked for if not. */
    canSee?: boolean;
    /** Home's: a band across the page. A profile's is a card, in the narrow
     *  column on a wide screen. */
    band?: boolean;
    /** No button, only its arrow: something above it is the thing to do. */
    quiet?: boolean;
}

/** Enough to pass every edge once they're tilted. */
const TILES = 24;

/** The year's own covers, tilted as they are behind the story, clear of the
 *  words on the left. */
const Wall = ({ covers, band }: { covers: string[]; band: boolean }) =>
    covers.length > 0 && (
        <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-[68%] overflow-hidden [mask-image:linear-gradient(to_right,transparent,rgb(0_0_0/0.55)_45%,rgb(0_0_0/0.9))]"
        >
            <span
                className={cn(
                    "absolute top-1/2 -right-[8%] grid w-[112%] -translate-y-1/2 -rotate-[8deg] grid-cols-4 gap-2",
                    band && "sm:grid-cols-8"
                )}
            >
                {Array.from({ length: TILES }, (_, i) => (
                    <img
                        // A cover can repeat, so its place is its key.
                        key={i}
                        src={igdbSized(covers[i % covers.length]!, "cover_big")}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="aspect-3/4 w-full rounded-xs object-cover"
                    />
                ))}
            </span>
        </span>
    );

/**
 * The way into someone's Wrapped, while the year's is offered (10 December
 * to 15 January) and only once there's a story to tell. The whole card is
 * the link.
 */
const WrappedCard = ({
    username,
    isOwner,
    canSee = true,
    band = false,
    quiet = false,
}: WrappedCardProps) => {
    const year = wrappedYearAt(new Date());
    const { data: wrapped } = useWrapped(username, year, canSee);
    const covers = (wrapped?.played ?? [])
        .flatMap((g) => (g.coverUrl ? [g.coverUrl] : []))
        .slice(0, TILES);

    if (year === null || !canSee || !wrapped?.eligible) return null;

    return (
        <Link
            to={wrappedPath(username, year)}
            aria-label={`${isOwner ? "Your" : `${username}’s`} PlayRates Wrapped ${year}`}
            // Dark in both themes, as art is at the top of a page.
            className={cardClass(
                cn(
                    "dark group relative isolate flex items-center justify-between gap-3.5 overflow-hidden px-4 py-5 text-content lift hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:px-5",
                    band ? "sm:gap-5" : "h-37"
                ),
                { padding: "none" }
            )}
        >
            <Wall covers={covers} band={band} />
            <span
                className={cn(
                    "flex flex-col items-start gap-1.5 font-display text-[1.375rem] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap",
                    band && "sm:flex-row sm:items-center sm:gap-2 sm:text-2xl"
                )}
            >
                {/* Its letters the size of the words, on their baseline. */}
                <Wordmark className="h-[1.1em] translate-y-[0.07em]" />
                <span>Wrapped {year}</span>
            </span>
            {quiet ? (
                <ChevronRight
                    size={24}
                    aria-hidden
                    className="shrink-0 transition-transform group-hover:translate-x-0.5 max-sm:hidden"
                />
            ) : (
                <span
                    className={buttonClass(
                        "bare",
                        "pointer-events-none shrink-0 border-white bg-white font-semibold text-(--ink-900)"
                    )}
                >
                    {/* "Open" alone wherever the title takes two lines. */}
                    {isOwner && band ? (
                        <>
                            <span className="sm:hidden">Open</span>
                            <span className="max-sm:hidden">
                                Open my Wrapped
                            </span>
                        </>
                    ) : (
                        "Open"
                    )}
                    <ChevronRight
                        size={17}
                        aria-hidden
                        className="-mr-1 transition-transform group-hover:translate-x-0.5"
                    />
                </span>
            )}
        </Link>
    );
};

export default WrappedCard;
