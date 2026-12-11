import type { Profile } from "@playrates/shared";
import RemoveFriendPopup from "./RemoveFriendPopup";
import DeclineRequestPopup from "./DeclineRequestPopup";
import BlockPopup from "./BlockPopup";
import EditProfilePopup from "./EditProfilePopup";
import BackgroundPicker from "./BackgroundPicker";

/* A union rather than a flag each, so two open at once isn't representable.
   Logs open through the log flow, as they do everywhere else. */
export type ProfileModal =
    | { kind: "removeFriend" }
    | { kind: "declineRequest" }
    | { kind: "block" }
    | { kind: "editProfile" }
    | { kind: "background" }
    | null;

interface ProfileModalsProps {
    modal: ProfileModal;
    setModal: (modal: ProfileModal) => void;
    targetUser: Profile;
    onRemoveFriend: () => Promise<void>;
    onDecline: () => void;
    onBlock: () => void;
    blockPending: boolean;
}

/** Renders whichever modal the page currently has open. */
const ProfileModals = ({
    modal,
    setModal,
    targetUser,
    onRemoveFriend,
    onDecline,
    onBlock,
    blockPending,
}: ProfileModalsProps) => {
    if (!modal) return null;

    return (
        <>
            {modal.kind === "removeFriend" && (
                <RemoveFriendPopup
                    closePopup={() => setModal(null)}
                    confirmRemove={onRemoveFriend}
                    friendName={targetUser.username}
                />
            )}

            {modal.kind === "declineRequest" && (
                <DeclineRequestPopup
                    name={targetUser.username}
                    onConfirm={onDecline}
                    onClose={() => setModal(null)}
                />
            )}

            {modal.kind === "block" && (
                <BlockPopup
                    name={targetUser.username}
                    isPending={blockPending}
                    onConfirm={onBlock}
                    onClose={() => setModal(null)}
                />
            )}

            {modal.kind === "background" && (
                <BackgroundPicker
                    profile={targetUser}
                    onClose={() => setModal(null)}
                />
            )}

            {modal.kind === "editProfile" && (
                <EditProfilePopup
                    closePopup={() => setModal(null)}
                    user={targetUser}
                />
            )}
        </>
    );
};

export default ProfileModals;
