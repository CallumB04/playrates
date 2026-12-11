import { useState } from "react";
import type { ProfileVisibility } from "@playrates/shared";
import Button from "../../ui/Button";
import SegmentedChoice from "../../ui/SegmentedChoice";
import Toggle from "../../ui/Toggle";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import { useUpdateProfile } from "../../../hooks/queries/useProfiles";
import { PRIVACY_OPTIONS } from "../../../pages/ProfilePage/components/privacyOptions";
import StepFrame from "./StepFrame";
import type { StepProps } from "./stepProps";

/** Who sees them, asked rather than assumed: members can be 13. */
const PrivacyStep = ({ titleId, preview, onNext }: StepProps) => {
    const profile = useAuth().user!;
    // Friends to start with, whatever the column says: the welcome is
    // where they choose, and the cautious choice is the one to change.
    const [visibility, setVisibility] = useState<ProfileVisibility>(
        profile.onboardedAt ? profile.profileVisibility : "friends"
    );
    const [showOnline, setShowOnline] = useState(!profile.hideOnline);
    const update = useUpdateProfile();
    const notify = useNotify();

    const hint = PRIVACY_OPTIONS.find((o) => o.value === visibility)?.hint;

    const save = async () => {
        if (preview) return onNext();
        try {
            await update.mutateAsync({
                profileVisibility: visibility,
                hideOnline: !showOnline,
            });
            onNext();
        } catch {
            notify("Couldn’t save that. Try again.", "error");
        }
    };

    return (
        <StepFrame
            titleId={titleId}
            title="Who can see your profile?"
            lead="Your games, reviews, lists and friends. Your username and picture always show. You can change this any time in Settings."
            busy={update.isPending}
            primary={
                <Button onClick={() => void save()} disabled={update.isPending}>
                    {update.isPending ? "Saving…" : "Continue"}
                </Button>
            }
        >
            <div className="flex flex-col gap-2">
                <SegmentedChoice
                    label="Who can see your profile"
                    segments={PRIVACY_OPTIONS.map(({ value, label, icon }) => ({
                        value,
                        label,
                        icon,
                    }))}
                    value={visibility}
                    onChange={setVisibility}
                    fill
                />
                <p className="text-body-sm text-content-secondary">{hint}.</p>
            </div>
            <Toggle
                checked={showOnline}
                onChange={setShowOnline}
                label="Show when I’m online"
                disabled={update.isPending}
                className="self-start text-body-sm text-content-secondary"
            />
        </StepFrame>
    );
};

export default PrivacyStep;
