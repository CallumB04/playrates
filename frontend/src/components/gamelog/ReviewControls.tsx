import Toggle from "../ui/Toggle";
import type { LogAction, LogDraft } from "./logEditorReducer";

/** Spoilers, and who can read it: over the review where it's
 *  written, expanded or not. */
const ReviewControls = ({
    draft,
    dispatch,
}: {
    draft: LogDraft;
    dispatch: (action: LogAction) => void;
}) => (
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
    </>
);

export default ReviewControls;
