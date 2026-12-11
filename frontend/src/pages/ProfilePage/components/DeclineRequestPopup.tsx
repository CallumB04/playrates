import ConfirmPopup from "../../../components/ui/ConfirmPopup";

interface DeclineRequestPopupProps {
    name: string;
    onConfirm: () => void;
    onClose: () => void;
}

/** Declining isn't removing a friend, so it says what it does instead. */
const DeclineRequestPopup = ({
    name,
    onConfirm,
    onClose,
}: DeclineRequestPopupProps) => (
    <ConfirmPopup
        title="Decline request"
        confirmLabel="Decline"
        tone="neutral"
        body={
            <>
                <span className="font-medium text-content">{name}</span> won’t
                be told, and can’t send you another request. You can still send
                them one yourself later.
            </>
        }
        onConfirm={() => {
            onConfirm();
            onClose();
        }}
        onClose={onClose}
    />
);

export default DeclineRequestPopup;
