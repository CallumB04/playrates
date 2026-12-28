import type { ReactNode } from "react";
import type { RichTextDoc } from "@playrates/shared";
import Popup from "../ui/Popup";
import Button from "../ui/Button";
import ReviewEditor from "./ReviewEditor";

interface ExpandedReviewProps {
    gameTitle?: string;
    value: RichTextDoc | null;
    onChange: (value: RichTextDoc) => void;
    placeholder: string;
    /** The spoiler and visibility switches, as the log editor shows them. */
    controls: ReactNode;
    /** The count, under the field. */
    count: ReactNode;
    onClose: () => void;
}

/**
 * The review field at the size of the screen, over the log editor. It edits
 * the editor's own draft as you type, so closing it is all "Done" does and
 * nothing written here can be lost by leaving another way.
 */
const ExpandedReview = ({
    gameTitle,
    value,
    onChange,
    placeholder,
    controls,
    count,
    onClose,
}: ExpandedReviewProps) => (
    <Popup
        onClose={onClose}
        titleId="expanded-review-title"
        full
        width="w-full sm:max-w-[960px]"
        title={gameTitle ?? "Your review"}
        footer={
            <div className="flex">
                <Button
                    onClick={onClose}
                    className="w-full sm:ml-auto sm:w-auto"
                >
                    Done
                </Button>
            </div>
        }
    >
        <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3.5">
                {controls}
            </div>
            <ReviewEditor
                label="Review"
                initial={value}
                onChange={onChange}
                placeholder={placeholder}
                tall
                autoFocus
            />
            <div className="-mt-3">{count}</div>
        </div>
    </Popup>
);

export default ExpandedReview;
