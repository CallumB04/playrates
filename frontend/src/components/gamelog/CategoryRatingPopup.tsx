import { useId, useState } from "react";
import {
    RATING_CATEGORIES,
    overallRating,
    type RatingBreakdown,
    type RatingCategory,
} from "@playrates/shared";
import { RATING_CATEGORY_LABEL } from "../../constants/ratingCategories";
import { formatRating } from "../../lib/format";
import Button from "../ui/Button";
import Popup from "../ui/Popup";
import DiscardPopup from "../ui/DiscardPopup";
import { useDiscardGuard } from "../ui/useDiscardGuard";
import RatingBadge from "../ui/RatingBadge";
import RatingMeter from "../ui/RatingMeter";
import Toggle from "../ui/Toggle";
import { ratingAfter, runningAverage } from "./categoryRating";

interface CategoryRatingPopupProps {
    gameTitle?: string;
    /** The game's wide art and its cover, as the log editor has them. */
    art?: string | null;
    cover?: string | null;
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
 * An advanced rating: the game scored on five things, in a popup of its
 * own so the log editor keeps one rating bar. All five are scored before
 * it saves; their average becomes the rating, unless its owner keeps the
 * one there.
 */
const CategoryRatingPopup = ({
    gameTitle,
    art,
    cover,
    initial,
    current,
    onSave,
    onClose,
}: CategoryRatingPopupProps) => {
    const titleId = useId();
    const [scores, setScores] = useState<
        Partial<Record<RatingCategory, number>>
    >(initial ?? {});
    const [useAverage, setUseAverage] = useState(true);

    const scored = RATING_CATEGORIES.filter((c) => scores[c] !== undefined);
    // Only a whole set saves; the figure follows the scores as they come.
    const complete = overallRating(scores);
    const shown = runningAverage(scores);
    // A rating there already, unless it's the same, is a choice to make.
    const asks = current !== null && shown !== current;

    const save = () => {
        if (complete === null) return;
        onSave(
            scores as RatingBreakdown,
            ratingAfter(complete, current, useAverage)
        );
    };

    const changed = RATING_CATEGORIES.some((c) => scores[c] !== initial?.[c]);
    const guard = useDiscardGuard(changed, onClose);

    return (
        <Popup
            onClose={guard.requestClose}
            canClose={guard.canClose}
            titleId={titleId}
            title="Advanced rating"
            eyebrow={gameTitle}
            art={art}
            cover={cover}
            blurb={
                "Score each out of 10. Their average can be your\u00a0rating."
            }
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
                            Remove
                        </button>
                    )}
                    <div className="flex w-full gap-2.5 sm:ml-auto sm:w-auto">
                        <Button
                            variant="secondary"
                            onClick={guard.requestClose}
                            className="flex-1 sm:flex-none"
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={save}
                            disabled={complete === null}
                            className="flex-1 sm:flex-none"
                        >
                            Save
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

                {/* The sum of the rows above, in the same type as them, on
                    the sunken plate the editor's figures sit on. */}
                <div className="rounded-md bg-surface-sunken px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                            <p className="text-body-sm font-medium text-content">
                                Average
                            </p>
                            <p
                                aria-live="polite"
                                className="text-label-sm text-content-muted"
                            >
                                {complete === null
                                    ? `${scored.length} of 5 scored`
                                    : asks
                                      ? `Your current rating is ${formatRating(current)}`
                                      : "This will be your rating"}
                            </p>
                        </div>
                        <RatingBadge
                            value={shown}
                            size="md"
                            className="shrink-0"
                        />
                    </div>
                    {asks && (
                        <label className="mt-3.5 flex cursor-pointer items-center justify-between gap-4 border-t border-subtle pt-1 sm:pt-3.5">
                            <span className="text-body-sm text-content-secondary">
                                Use the average as your new rating
                            </span>
                            <Toggle
                                checked={useAverage}
                                onChange={setUseAverage}
                                label="Use the average as your new rating"
                                labelPosition="hidden"
                            />
                        </label>
                    )}
                </div>
            </div>
            <DiscardPopup guard={guard} />
        </Popup>
    );
};

export default CategoryRatingPopup;
