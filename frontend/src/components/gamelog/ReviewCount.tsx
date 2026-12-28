import { REVIEW_MAX_CHARS } from "@playrates/shared";
import { cn } from "../../lib/cn";
import { reviewLength, type LogDraft } from "./logEditorReducer";

/** How long the review is against its limit, under the field. */
const ReviewCount = ({ draft }: { draft: LogDraft }) => {
    const length = reviewLength(draft);
    return (
        <p
            className={cn(
                "mt-2 text-right text-label-sm tabular-nums",
                length > REVIEW_MAX_CHARS ? "text-danger" : "text-content-muted"
            )}
        >
            {length} / {REVIEW_MAX_CHARS}
        </p>
    );
};

export default ReviewCount;
