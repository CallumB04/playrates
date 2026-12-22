import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight } from "lucide-react";
import { wrappedPath, wrappedYearAt } from "@playrates/shared";
import { buttonClass } from "../ui/buttonClass";
import { cardClass } from "../ui/cardClass";
import { useWrapped } from "../../hooks/queries/useWrapped";
import { useCycle } from "../../hooks/useCycle";
import ArtBackdrop from "../game/ArtBackdrop";

interface WrappedCardProps {
    username: string;
    isOwner: boolean;
    /** Whether the viewer may see the profile; nothing is asked for if not. */
    canSee?: boolean;
    /** Home's one invitation, with a button to open it. The profile already has
     *  its own (the Gaming 25), so there it stays plain. */
    feature?: boolean;
    /** Home's one primary action, while nothing above has it. */
    primary?: boolean;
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
    primary = false,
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
            className={cardClass(
                "group relative isolate flex items-center gap-3.5 overflow-hidden px-4 py-4 lift hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:gap-5 sm:px-5",
                { padding: "none" }
            )}
        >
            {/* The year's games behind it, one fading into the next, as
                the story itself is lit. */}
            <ArtBackdrop url={arts[at]} fade="banner" slow />
            <img
                src="/favicon.svg"
                alt=""
                className="size-12 shrink-0 rounded-[23%] shadow-plate sm:size-14"
            />
            <span className="min-w-0 flex-1 font-display text-lg leading-tight font-semibold tracking-[-0.02em] text-balance text-content sm:text-xl">
                {isOwner ? "Your" : `${username}’s`} PlayRates Wrapped {year}
            </span>
            {feature ? (
                <span
                    className={buttonClass(
                        primary ? "primary" : "secondary",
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
