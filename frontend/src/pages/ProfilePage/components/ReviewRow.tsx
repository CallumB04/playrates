import { Link } from "react-router-dom";
import { Pin } from "lucide-react";
import type { ReviewWithAuthor } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import RatingBadge from "../../../components/ui/RatingBadge";
import { SpoilerNote } from "../../../components/ui/SpoilerCover";
import StatusBadge from "../../../components/ui/StatusBadge";
import { reviewStatus } from "../../../lib/reviewStatus";
import { formatHours, relativeTime } from "../../../lib/format";
import { cn } from "../../../lib/cn";

/** One of somebody's reviews. The view carries the game, so no fan-out.
 *  On its owner's own, with a pin to put it on their profile. */
const ReviewRow = ({
    review,
    pin,
}: {
    review: ReviewWithAuthor;
    pin?: { on: boolean; toggle: () => void };
}) => {
    const status = reviewStatus(review);

    const row = (
        // Straight to the review on the game's page, not just to the game.
        <Link
            to={`/game/${review.game.id}#review-${review.id}`}
            className="group flex gap-4 rounded-md py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:gap-5"
        >
            <GameCover
                coverUrl={review.game.coverUrl}
                title={review.game.title}
                /* self-start: the row stretches its children to the review's
                   height by default, which overrides the aspect ratio — a
                   long review made a cover three times as tall as it is
                   wide. */
                className="aspect-3/4 w-20 shrink-0 self-start rounded-sm shadow-cover sm:w-24"
            />

            <span className="min-w-0 flex-1">
                <span
                    className={cn(
                        "flex items-start justify-between gap-4",
                        pin && review.rating === null && "pr-10"
                    )}
                >
                    <span className="font-display text-[19px] leading-tight font-semibold tracking-[-0.01em] text-content group-hover:text-brand-text sm:text-[20px]">
                        {review.game.title}
                    </span>
                    {review.rating !== null && (
                        <RatingBadge
                            value={review.rating}
                            size="review"
                            className="shrink-0"
                        />
                    )}
                </span>
                <span
                    className={cn(
                        "mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-content-muted",
                        // Clear of the pin, under the rating.
                        pin && review.rating !== null && "pr-10"
                    )}
                >
                    {status && <StatusBadge status={status} />}
                    <span>
                        {review.hoursPlayed !== null &&
                            `Reviewed at ${formatHours(review.hoursPlayed)} played, `}
                        {relativeTime(review.createdAt)}
                    </span>
                </span>
                {review.containsSpoilers ? (
                    <SpoilerNote className="mt-3" />
                ) : (
                    <span className="mt-3 line-clamp-4 max-w-[68ch] text-body leading-7 text-content-secondary">
                        {review.body}
                    </span>
                )}
            </span>
        </Link>
    );
    if (!pin) return row;
    // Beside the link rather than in it: a button can't sit inside one.
    return (
        <div className="relative">
            {row}
            <button
                type="button"
                aria-pressed={pin.on}
                aria-label={
                    pin.on
                        ? `Unpin ${review.game.title} from your profile`
                        : `Pin ${review.game.title} to your profile`
                }
                onClick={pin.toggle}
                className={cn(
                    // Under the rating, its icon on the rating's right edge.
                    "absolute -right-2.5 grid size-9 cursor-pointer place-items-center rounded-sm before:absolute before:-inset-1 before:content-['']",
                    review.rating === null ? "top-4" : "top-13",
                    "focus-visible:outline-2 focus-visible:outline-brand",
                    pin.on
                        ? "text-brand-text hover:bg-surface-hover"
                        : "text-content-muted hover:bg-surface-hover hover:text-content"
                )}
            >
                <Pin
                    size={15}
                    fill={pin.on ? "currentColor" : "none"}
                    aria-hidden
                />
            </button>
        </div>
    );
};

export default ReviewRow;
