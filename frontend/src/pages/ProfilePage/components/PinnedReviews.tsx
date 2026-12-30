import { useState } from "react";
import type { ReviewWithAuthor } from "@playrates/shared";
import { useUserReviews } from "../../../hooks/queries/useReviews";
import { useEditParam } from "../lib/useEditParam";
import { usePinReviews } from "../lib/usePinReviews";
import ChoosePins from "./ChoosePins";
import { ChooseButton, PinPrompt } from "./PinPrompt";
import ReviewRow from "./ReviewRow";
import Section from "./Section";
import { cn } from "../../../lib/cn";
import { plural } from "../../../lib/format";

interface PinnedReviewsProps {
    username: string;
    reviews: ReviewWithAuthor[];
    isOwner: boolean;
}

/** The reviews a member pinned to the top of their profile. With none yet,
 *  its owner has the way to choose. */
const PinnedReviews = ({ username, reviews, isOwner }: PinnedReviewsProps) => {
    const [asked, doneAsking] = useEditParam("pinned_reviews");
    const [choosing, setChoosing] = useState(false);
    const chooser = isOwner && (choosing || asked) && (
        <ChooseReviews
            username={username}
            onClose={() => {
                setChoosing(false);
                doneAsking();
            }}
        />
    );
    if (reviews.length === 0)
        return (
            isOwner && (
                <PinPrompt onClick={() => setChoosing(true)} popup={chooser}>
                    Pin a review
                </PinPrompt>
            )
        );
    return (
        <Section
            title={`Pinned ${plural(reviews.length, "review")}`}
            trailing={
                isOwner && <ChooseButton onClick={() => setChoosing(true)} />
            }
        >
            <div
                className={cn(
                    "grid gap-8",
                    reviews.length > 1 &&
                        "@min-[60rem]:grid-cols-2 @min-[60rem]:gap-x-14"
                )}
            >
                {reviews.map((review) => (
                    <ReviewRow key={review.id} review={review} bare />
                ))}
            </div>
            {chooser}
        </Section>
    );
};

/** Your reviews, to pick the pinned ones from, in order. */
const ChooseReviews = ({
    username,
    onClose,
}: {
    username: string;
    onClose: () => void;
}) => {
    const { slots, pinned, save, saving } = usePinReviews();
    const { data, isLoading } = useUserReviews(username, {
        page: 1,
        limit: 50,
    });
    return (
        <ChoosePins
            title="Pinned reviews"
            slots={slots}
            slotItem="slot_pinned_review"
            pinned={pinned}
            choices={(data?.data ?? []).map((review) => ({
                id: review.id,
                title: review.game.title,
                detail: review.body,
            }))}
            loading={isLoading}
            saving={saving}
            onSave={(picked) => save(picked, onClose)}
            onClose={onClose}
        />
    );
};

export default PinnedReviews;
