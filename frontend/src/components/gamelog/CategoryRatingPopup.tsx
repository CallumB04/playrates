import { useId, useState } from "react";
import {
    RATING_CATEGORIES,
    overallRating,
    type RatingBreakdown,
    type RatingCategory,
} from "@playrates/shared";
import { RATING_CATEGORY_LABEL } from "../../constants/ratingCategories";
import { formatRating } from "../../lib/format";
import { cn } from "../../lib/cn";
import Button from "../ui/Button";
import Popup from "../ui/Popup";
import RatingMeter from "../ui/RatingMeter";
import SegmentedChoice from "../ui/SegmentedChoice";
import { ratingAfter, type RatingChoice } from "./categoryRating";

interface CategoryRatingPopupProps {
    gameTitle?: string;
    /** The scores already saved on this log, to change. */
    initial: RatingBreakdown | null;
    /** The log's rating as it stands, to keep or replace. */
    current: number | null;
    /** The five scores, and the rating to go with them: undefined keeps
     *  the one there. Null scores take the scores away. */
    onSave: (breakdown: RatingBreakdown | null, rating?: number) => void;
    onClose: () => void;
}

/**
 * Rating a game category by category, in a popup of its own so the log
 * editor keeps one rating bar. All five are scored before it saves; their
 * average becomes the rating, unless there's one already worth keeping.
 */
const CategoryRatingPopup = ({
    gameTitle,
    initial,
    current,
    onSave,
    onClose,
}: CategoryRatingPopupProps) => {
    const titleId = useId();
    const [scores, setScores] = useState<
        Partial<Record<RatingCategory, number>>
    >(initial ?? {});
    const [choice, setChoice] = useState<RatingChoice>("average");

    const scored = RATING_CATEGORIES.filter((c) => scores[c] !== undefined);
    const average = overallRating(scores);
    // Only a different rating is a choice to make.
    const asks = average !== null && current !== null && current !== average;

    const save = () => {
        if (average === null) return;
        onSave(
            scores as RatingBreakdown,
            ratingAfter(average, current, choice)
        );
    };

    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            title="Rate by category"
            eyebrow={gameTitle}
            blurb="Score all five out of 10. Their average can be your rating."
            width="w-full sm:max-w-lg"
            long
            footer={
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {initial && (
                        <button
                            type="button"
                            onClick={() => onSave(null)}
                            className="min-h-11 text-label text-danger lift hover:underline sm:min-h-0"
                        >
                            Remove scores
                        </button>
                    )}
                    <div className="flex w-full gap-2.5 sm:ml-auto sm:w-auto">
                        <Button
                            variant="secondary"
                            onClick={onClose}
                            className="flex-1 sm:flex-none"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={save}
                            disabled={average === null}
                            className="flex-1 sm:flex-none"
                        >
                            Save scores
                        </Button>
                    </div>
                </div>
            }
        >
            <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-4">
                    {RATING_CATEGORIES.map((category) => (
                        <RatingMeter
                            key={category}
                            step={1}
                            compact
                            titled
                            hint={false}
                            label={RATING_CATEGORY_LABEL[category]}
                            value={scores[category] ?? null}
                            onChange={(value) =>
                                setScores((all) => {
                                    const next = { ...all };
                                    if (value === null) delete next[category];
                                    else next[category] = value;
                                    return next;
                                })
                            }
                        />
                    ))}
                </div>

                <div className="rounded-md border border-subtle bg-surface-sunken/50 px-4 py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                        <span className="text-label text-content-muted">
                            Average
                        </span>
                        <span className="font-mono tabular-nums">
                            <span
                                className={cn(
                                    "text-[22px]",
                                    average === null
                                        ? "text-content-muted"
                                        : "text-brand-text"
                                )}
                            >
                                {average === null ? "–" : formatRating(average)}
                            </span>
                            <span className="text-content-muted">/10</span>
                        </span>
                    </div>
                    <p
                        aria-live="polite"
                        className="mt-1 text-body-sm text-content-secondary"
                    >
                        {average === null
                            ? `${scored.length} of 5 scored. Score all five to save.`
                            : asks
                              ? `You rated it ${formatRating(current)} before.`
                              : `This will be your rating.`}
                    </p>
                    {asks && (
                        <SegmentedChoice
                            label="Your rating"
                            fill
                            className="mt-3"
                            value={choice}
                            onChange={setChoice}
                            segments={[
                                {
                                    value: "average",
                                    label: `Use ${formatRating(average)}`,
                                },
                                {
                                    value: "keep",
                                    label: `Keep ${formatRating(current)}`,
                                },
                            ]}
                        />
                    )}
                </div>
            </div>
        </Popup>
    );
};

export default CategoryRatingPopup;
