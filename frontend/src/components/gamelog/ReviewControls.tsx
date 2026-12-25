import { REVIEW_MAX_CHARS } from "@playrates/shared";
import { cn } from "../../lib/cn";
import Toggle from "../ui/Toggle";
import {
    reviewLength,
    type LogAction,
    type LogDraft,
} from "./logEditorReducer";

/** Spoilers, who can read it, and the count: over the review where it's
 *  written, expanded or not. */
const ReviewControls = ({
    draft,
    dispatch,
}: {
    draft: LogDraft;
    dispatch: (action: LogAction) => void;
}) => {
    const length = reviewLength(draft);
    return (
        <>
            <Toggle
                checked={draft.reviewSpoilers}
                onChange={(value) =>
                    dispatch({ type: "set", field: "reviewSpoilers", value })
                }
                label="Spoilers"
            />
            <Toggle
                checked={draft.reviewIsPublic}
                onChange={(value) =>
                    dispatch({ type: "set", field: "reviewIsPublic", value })
                }
                label={draft.reviewIsPublic ? "Public" : "Private"}
            />
            <span
                className={cn(
                    "text-label-sm tabular-nums",
                    length > REVIEW_MAX_CHARS
                        ? "text-danger"
                        : "text-content-muted"
                )}
            >
                {length} / {REVIEW_MAX_CHARS}
            </span>
        </>
    );
};

export default ReviewControls;
