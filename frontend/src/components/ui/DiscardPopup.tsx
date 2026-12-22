import ConfirmPopup from "./ConfirmPopup";
import type { DiscardGuard } from "./useDiscardGuard";

/** The question `useDiscardGuard` asks, when it's asking. */
const DiscardPopup = ({
    guard,
    title = "Discard your changes?",
    body = "What you’ve changed here won’t be saved.",
    confirmLabel = "Discard",
}: {
    guard: DiscardGuard;
    title?: string;
    body?: string;
    confirmLabel?: string;
}) =>
    guard.asking ? (
        <ConfirmPopup
            title={title}
            body={body}
            confirmLabel={confirmLabel}
            cancelLabel="Keep editing"
            onConfirm={guard.discard}
            onClose={guard.keep}
        />
    ) : null;

export default DiscardPopup;
