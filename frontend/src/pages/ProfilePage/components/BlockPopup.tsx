import ConfirmPopup from "../../../components/ui/ConfirmPopup";

interface BlockPopupProps {
    name: string;
    isPending: boolean;
    onConfirm: () => void;
    onClose: () => void;
}

const BlockPopup = ({
    name,
    isPending,
    onConfirm,
    onClose,
}: BlockPopupProps) => (
    <ConfirmPopup
        title={`Block ${name}?`}
        confirmLabel="Block"
        isPending={isPending}
        body={
            <>
                You won’t see each other’s threads, replies or reactions, and
                neither of you can send the other a friend request. If you’re
                friends, that ends too. They won’t be told, and you can unblock
                them in Settings.
            </>
        }
        onConfirm={onConfirm}
        onClose={onClose}
    />
);

export default BlockPopup;
