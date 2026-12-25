import { useEffect, useRef, useState } from "react";
import type {
    ReviewSort,
    ReviewWithAuthor,
    ReactionKey,
} from "@playrates/shared";
import { Link } from "react-router-dom";
import ProfilePicture, {
    PrivateProfilePicture,
} from "../../../components/ProfilePicture";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import Skeleton, { TextSkeleton } from "../../../components/ui/Skeleton";
import Dropdown from "../../../components/ui/Dropdown";
import StatusBadge from "../../../components/ui/StatusBadge";
import ExpandableText from "./ExpandableText";
import SpoilerCover from "../../../components/ui/SpoilerCover";
import { cn } from "../../../lib/cn";
import RatingBadge from "../../../components/ui/RatingBadge";
import ReactionBar from "../../../components/ui/ReactionBar";
import { whyCannotVote } from "../../../lib/voting";
import Button from "../../../components/ui/Button";
import { Flag, PenLine } from "lucide-react";
import ReportDialog from "../../../components/ReportDialog";
import { reviewStatus } from "../../../lib/reviewStatus";
import {
    formatCount,
    formatHours,
    plural,
    relativeTime,
} from "../../../lib/format";
import { usePlayedOn } from "../../../components/gamelog/usePlayedOn";
import { groupByAuthor } from "../lib/groupReviews";

const SORTS: { value: ReviewSort; label: string }[] = [
    { value: "recent", label: "Most recent" },
    { value: "helpful", label: "Most helpful" },
    { value: "oldest", label: "Oldest first" },
    { value: "rating-high", label: "Highest rated" },
    { value: "rating-low", label: "Lowest rated" },
];

interface GameReviewsProps {
    reviews: ReviewWithAuthor[];
    /** How many logs the viewer has of this game, one per console. */
    logCount: number;
    /** Whether one of the viewer's logs has a review to edit. */
    hasReview?: boolean;
    /** Opens the log editor. Omitted when signed out. */
    onWriteReview?: () => void;
    /** Who is looking, so their own reviews refuse a vote. Unset when signed
     *  out. */
    viewerId: string | undefined;
    onVote?: (reviewId: number, reaction: ReactionKey) => unknown;
    total: number;
    sort: ReviewSort;
    onSortChange: (sort: ReviewSort) => void;
    isLoading: boolean;
}

const GameReviews = ({
    reviews,
    logCount,
    hasReview = false,
    onWriteReview,
    viewerId,
    onVote,
    total,
    sort,
    onSortChange,
    isLoading,
}: GameReviewsProps) => {
    /* A link to one review lands before the list has loaded, so the browser
       has nothing to scroll to and the card's :target styling is all that
       survives. Once: re-sorting should not yank the page back. */
    const jumped = useRef(false);
    const [landedOn, setLandedOn] = useState<string | null>(null);
    const [reporting, setReporting] = useState<number | null>(null);
    const playedOn = usePlayedOn();
    const hasLog = logCount > 0;
    useEffect(() => {
        if (jumped.current || isLoading || reviews.length === 0) return;
        const id = window.location.hash.slice(1);
        if (!id) return;
        const target = document.getElementById(id);
        if (!target) return;
        jumped.current = true;
        target.scrollIntoView({ block: "center" });
        /* :target only matches on a real fragment navigation, so arriving
           from a link inside the app scrolls but never lights the card. */
        setLandedOn(id);
    }, [isLoading, reviews]);

    return (
        <section>
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-3 border-b border-subtle pb-2.5">
                <h2 className="font-display text-section text-content">
                    Reviews
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                    {isLoading ? (
                        <Skeleton className="inline-block h-3 w-16" />
                    ) : (
                        <span className="text-label text-content-muted">
                            {formatCount(total)} {plural(total, "review")}
                        </span>
                    )}
                    {onWriteReview && (
                        // The empty state carries its own action, so skip it there.
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={onWriteReview}
                            className="min-h-11 sm:min-h-9"
                        >
                            <PenLine size={14} aria-hidden />
                            {logCount > 1
                                ? "Review a platform"
                                : hasReview
                                  ? "Edit review"
                                  : "Write a review"}
                        </Button>
                    )}
                    <Dropdown
                        options={SORTS}
                        value={sort}
                        onChange={(next) => onSortChange(next as ReviewSort)}
                        aria-label={`Sort reviews: ${SORTS.find((o) => o.value === sort)?.label}`}
                        lead="Sort by"
                        className="w-52"
                    />
                </div>
            </div>

            {isLoading ? (
                <TextSkeleton lines={4} />
            ) : reviews.length === 0 ? (
                <EmptyPlate
                    title="No reviews yet"
                    body={
                        hasLog
                            ? "Add a review to your log and it shows here."
                            : "Log this game to write the first one."
                    }
                    action={
                        onWriteReview ? (
                            <Button variant="secondary" onClick={onWriteReview}>
                                {hasLog ? "Add review" : "Log this game"}
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                groupByAuthor(reviews).map(({ author, reviews: theirs }) => (
                    <article
                        key={`${author?.id ?? "private"}-${theirs[0]!.id}`}
                        className="grid grid-cols-[38px_minmax(0,1fr)] gap-4 border-b border-subtle py-4 last:border-b-0"
                    >
                        {author ? (
                            <ProfilePicture
                                variant="friendRow"
                                file={author.avatarUrl ?? ""}
                                accent={author.accent}
                                username={author.username}
                                link={false}
                            />
                        ) : (
                            <PrivateProfilePicture variant="friendRow" />
                        )}
                        <div className="flex min-w-0 flex-col">
                            {theirs.map((review, index) => {
                                const PlatformIcon = playedOn(review).Icon;
                                const platformName = playedOn(review).name;
                                return (
                                    <div
                                        key={review.id}
                                        id={`review-${review.id}`}
                                        className={cn(
                                            "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 target:bg-brand-subtle",
                                            index > 0 &&
                                                "mt-4 border-t border-dashed border-subtle pt-4",
                                            landedOn ===
                                                `review-${review.id}` &&
                                                "bg-brand-subtle"
                                        )}
                                    >
                                        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                                            {index === 0 &&
                                                (author ? (
                                                    <Link
                                                        to={`/user/${author.username}`}
                                                        className="text-body-sm font-semibold text-content hover:text-brand-text"
                                                    >
                                                        {author.username}
                                                    </Link>
                                                ) : (
                                                    <span className="text-body-sm font-semibold text-content-secondary">
                                                        Private account
                                                    </span>
                                                ))}
                                            {/* Which console the take is
                                                about: a port can be a
                                                different game. */}
                                            {platformName && (
                                                <span className="inline-flex items-center gap-1.5 text-label-sm text-content-secondary">
                                                    <PlatformIcon
                                                        size={13}
                                                        aria-hidden
                                                    />
                                                    {platformName}
                                                </span>
                                            )}
                                            {reviewStatus(review) && (
                                                <StatusBadge
                                                    status={reviewStatus(
                                                        review
                                                    )!}
                                                />
                                            )}
                                            {review.hoursPlayed !== null && (
                                                <span className="text-label-sm text-content-muted">
                                                    Reviewed at{" "}
                                                    <span className="font-mono">
                                                        {formatHours(
                                                            review.hoursPlayed
                                                        )}
                                                    </span>{" "}
                                                    played
                                                </span>
                                            )}
                                            {/* Its own page: a link
                                                to share, and a page to
                                                be found by. */}
                                            <Link
                                                to={`/review/${review.id}`}
                                                className="relative text-label-sm text-content-muted before:absolute before:-inset-3 before:content-[''] hover:text-content hover:underline"
                                            >
                                                {relativeTime(review.createdAt)}
                                            </Link>
                                        </div>
                                        <RatingBadge
                                            value={review.rating}
                                            size="row"
                                        />
                                        <div className="col-span-2 min-w-0">
                                            {/* The full width of the row: a
                                                review is prose, and a
                                                character cap made every one
                                                of them a narrow column with
                                                the rest of the row empty
                                                beside it. */}
                                            <SpoilerCover
                                                covered={
                                                    review.containsSpoilers
                                                }
                                                revealLabel="Show review"
                                            >
                                                <ExpandableText
                                                    text={review.body}
                                                    lines={3}
                                                    className="text-sm"
                                                    moreLabel="Show more"
                                                />
                                            </SpoilerCover>
                                        </div>
                                        {/* Under the text, across the row:
                                            beside it, a few kinds of
                                            reaction took the width and left
                                            the review a letter wide on a
                                            phone. */}
                                        <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                                            <ReactionBar
                                                by={author?.username}
                                                voteCount={review.voteCount}
                                                myReaction={review.myReaction}
                                                reactions={review.reactions}
                                                disabledReason={whyCannotVote(
                                                    viewerId,
                                                    author?.id
                                                )}
                                                onReact={(reaction) =>
                                                    onVote?.(
                                                        review.id,
                                                        reaction
                                                    )
                                                }
                                            />
                                            {viewerId &&
                                                viewerId !== author?.id && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() =>
                                                            setReporting(
                                                                review.id
                                                            )
                                                        }
                                                        aria-label={
                                                            author
                                                                ? `Report ${author.username}’s review`
                                                                : "Report this review"
                                                        }
                                                        className="-mr-2.5 ml-auto min-h-11 px-2.5 text-content-muted sm:min-h-8"
                                                    >
                                                        <Flag
                                                            size={13}
                                                            aria-hidden
                                                        />
                                                        {/* The flag alone on a phone, so it
                                                            stays on the reactions' row. */}
                                                        <span className="max-sm:sr-only">
                                                            Report
                                                        </span>
                                                    </Button>
                                                )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </article>
                ))
            )}
            {reporting !== null && (
                <ReportDialog
                    targetType="review"
                    targetId={reporting}
                    onClose={() => setReporting(null)}
                />
            )}
        </section>
    );
};

export default GameReviews;
