import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
    GAME_REQUEST_NOTE_MAX,
    GAME_REQUEST_TITLE_MAX,
} from "@playrates/shared";
import { createGameRequest } from "../../api/endpoints/gameRequests";
import { useNotify } from "../../contexts/NotificationContext";
import Popup from "../ui/Popup";
import ConfirmPopup from "../ui/ConfirmPopup";
import Button from "../ui/Button";
import Field from "../ui/Field";
import { Input, Textarea } from "../ui/Input";

interface AskForGamePopupProps {
    /** What was searched for, to start the title from. */
    initialTitle: string;
    onClose: () => void;
}

/** Asking for a game the library doesn't have, for the admins to add. */
const AskForGamePopup = ({ initialTitle, onClose }: AskForGamePopupProps) => {
    const titleId = useId();
    const formId = useId();
    const notify = useNotify();
    const [title, setTitle] = useState(initialTitle);
    const [note, setNote] = useState("");
    const [attempted, setAttempted] = useState(false);
    const [confirming, setConfirming] = useState(false);

    const send = useMutation({
        mutationFn: () =>
            createGameRequest({
                title: title.trim(),
                note: note.trim() || undefined,
            }),
        onSuccess: () => {
            notify("Thanks. We’ll look for it.", "success");
            onClose();
        },
    });

    const dirty = note.trim() !== "" || title.trim() !== initialTitle.trim();
    const requestClose = () => (dirty ? setConfirming(true) : onClose());
    const missing = !title.trim();

    return (
        <>
            <Popup
                onClose={requestClose}
                canClose={() => {
                    if (dirty) setConfirming(true);
                    return !dirty;
                }}
                titleId={titleId}
                width="w-full sm:max-w-md"
                title="Ask for a game"
                blurb="Tell us which game is missing and we’ll look into adding it."
                footer={
                    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={requestClose}
                            disabled={send.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form={formId}
                            disabled={send.isPending}
                        >
                            {send.isPending ? "Sending…" : "Send"}
                        </Button>
                    </div>
                }
            >
                <form
                    id={formId}
                    noValidate
                    className="flex flex-col gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setAttempted(true);
                        if (!missing && !send.isPending) send.mutate();
                    }}
                >
                    <Field
                        label="Game"
                        error={
                            attempted && missing ? "Say which game" : undefined
                        }
                    >
                        {(a11y) => (
                            <Input
                                {...a11y}
                                value={title}
                                maxLength={GAME_REQUEST_TITLE_MAX}
                                onChange={(event) =>
                                    setTitle(event.target.value)
                                }
                            />
                        )}
                    </Field>
                    <Field
                        label="Anything that helps us find it"
                        help="Optional. The year, the platform, a link."
                    >
                        {(a11y) => (
                            <Textarea
                                {...a11y}
                                rows={3}
                                maxLength={GAME_REQUEST_NOTE_MAX}
                                value={note}
                                onChange={(event) =>
                                    setNote(event.target.value)
                                }
                            />
                        )}
                    </Field>
                </form>
            </Popup>
            {confirming && (
                <ConfirmPopup
                    title="Don’t ask for it?"
                    body="What you’ve written here won’t be sent."
                    confirmLabel="Don’t send"
                    cancelLabel="Keep editing"
                    onConfirm={onClose}
                    onClose={() => setConfirming(false)}
                />
            )}
        </>
    );
};

export default AskForGamePopup;
