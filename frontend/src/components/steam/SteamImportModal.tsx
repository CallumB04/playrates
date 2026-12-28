import { useId, useState, type ComponentType } from "react";
import { useMutation } from "@tanstack/react-query";
import type { SteamLibraryItem, SteamPreview } from "@playrates/shared";
import { ApiError, previewSteamLibrary } from "../../api";
import Button from "../ui/Button";
import { Input } from "../ui/Input";
import DiscardPopup from "../ui/DiscardPopup";
import Popup, { type PopupProps } from "../ui/Popup";
import { useDiscardGuard } from "../ui/useDiscardGuard";
import SteamReview from "./SteamReview";

const failure = (error: unknown): string => {
    if (error instanceof ApiError) {
        if (error.code === "steam_private") {
            return "That library is private. In Steam, set Game details to Public in your profile’s Privacy Settings, then try again.";
        }
        if (error.status === 404) return "We couldn’t find that Steam profile.";
        if (error.status === 422) {
            return "That isn’t a Steam profile link, name or id.";
        }
        if (error.status === 429)
            return "That’s a lot of looking. Try again in a minute.";
    }
    return "Steam didn’t answer. Try again in a moment.";
};

/**
 * Bring in a Steam library: find it, look it over, add it. Nothing is
 * added until the button is pressed.
 */
const SteamImportModal = ({
    initialProfile = "",
    available = true,
    onClose,
    onSheet,
    frame: Frame = Popup,
    onImported,
    first,
}: {
    initialProfile?: string;
    /** Off where the server has no Steam key: said plainly, not failed. */
    available?: boolean;
    onClose: () => void;
    onSheet?: () => void;
    /** What it stands in: a popup, or the welcome's whole screen. */
    frame?: ComponentType<PopupProps>;
    /** For whoever shows the games landing itself, in place of a toast. */
    onImported?: (games: number) => void;
    /** Which games to list first. */
    first?: SteamLibraryItem["suggested"];
}) => {
    const titleId = useId();
    const formId = useId();
    const [profile, setProfile] = useState(initialProfile);
    const [preview, setPreview] = useState<SteamPreview | null>(null);
    const [changed, setChanged] = useState(false);
    const guard = useDiscardGuard(changed, onClose);

    const find = useMutation({
        mutationFn: () => previewSteamLibrary(profile),
        onSuccess: setPreview,
    });

    if (!available) {
        return (
            <Frame
                onClose={onClose}
                titleId={titleId}
                width="w-full sm:max-w-lg"
                title="Import from Steam"
                blurb={
                    <p>
                        Steam import isn’t switched on here right now. You can
                        still bring your games in from a spreadsheet.
                    </p>
                }
                footer={
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={onClose}
                            className="w-full sm:w-auto"
                        >
                            Close
                        </Button>
                        {onSheet && (
                            <Button
                                type="button"
                                onClick={onSheet}
                                className="w-full sm:w-auto"
                            >
                                Use a spreadsheet
                            </Button>
                        )}
                    </div>
                }
            />
        );
    }

    return (
        <Frame
            onClose={guard.requestClose}
            canClose={guard.canClose}
            titleId={titleId}
            width="w-full sm:max-w-2xl"
            title="Import from Steam"
            blurb={
                !preview && (
                    <p>
                        Paste your Steam profile link, or your custom profile
                        name. Your game details need to be public on Steam.
                        You’ll see everything before anything is added.
                    </p>
                )
            }
            footer={
                !preview && (
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={onClose}
                            className="w-full sm:w-auto"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form={formId}
                            disabled={
                                profile.trim().length < 2 || find.isPending
                            }
                            className="w-full sm:w-auto"
                        >
                            {find.isPending ? "Looking…" : "Find my games"}
                        </Button>
                    </div>
                )
            }
        >
            {!preview ? (
                <form
                    id={formId}
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        find.mutate();
                    }}
                >
                    <label className="flex flex-col gap-2">
                        <span className="text-label text-content-secondary">
                            Steam profile
                        </span>
                        <Input
                            value={profile}
                            onChange={(event) => setProfile(event.target.value)}
                            placeholder="steamcommunity.com/id/yourname"
                            autoComplete="off"
                            aria-invalid={find.isError || undefined}
                            maxLength={200}
                        />
                    </label>
                    {find.isError && (
                        <p role="alert" className="text-body-sm text-danger">
                            {failure(find.error)}
                        </p>
                    )}
                </form>
            ) : (
                <SteamReview
                    preview={preview}
                    onClose={guard.requestClose}
                    onDone={onClose}
                    onDirty={setChanged}
                    onImported={onImported}
                    first={first}
                />
            )}
            <DiscardPopup
                guard={guard}
                title="Stop importing?"
                body="Nothing’s been added yet, and what you’ve chosen here will be lost."
                confirmLabel="Stop"
            />
        </Frame>
    );
};

export default SteamImportModal;
