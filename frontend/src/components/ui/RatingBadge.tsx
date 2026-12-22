import { formatAverageRating, formatRating } from "../../lib/format";
import { cn } from "../../lib/cn";

type BadgeSize = "sm" | "row" | "md" | "lg" | "review" | "hero";

const SIZE: Record<BadgeSize, string> = {
    sm: "text-figure-sm",
    row: "text-figure-row",
    md: "text-figure-lg",
    lg: "text-figure",
    /** Beside the game's name on one of somebody's reviews. */
    review: "text-[24px] sm:text-[26px]",
    /** A game page's own score. */
    hero: "text-[52px] font-semibold tracking-[-0.04em] sm:text-[64px]",
};

interface RatingBadgeProps {
    value: number | null;
    size?: BadgeSize;
    /** An average across people, shown to two decimals. */
    average?: boolean;
    className?: string;
}

/**
 * A rating, wherever one is shown. The "/10" carries the scale so the figure
 * needs no meter beside it to be read. An unrated thing keeps the shape and
 * drops the colour, so a column of them still lines up.
 */
const RatingBadge = ({
    value,
    size = "sm",
    average = false,
    className,
}: RatingBadgeProps) => (
    <span
        className={cn(
            "font-mono leading-none tabular-nums",
            SIZE[size],
            value === null ? "text-content-muted" : "text-brand-text",
            className
        )}
    >
        {average ? formatAverageRating(value) : formatRating(value)}
        <span
            className={cn(
                "text-content-muted",
                size === "hero"
                    ? "text-[0.4em]"
                    : size === "review"
                      ? "text-[0.5em]"
                      : "text-[0.72em]"
            )}
        >
            /10
        </span>
    </span>
);

export default RatingBadge;
