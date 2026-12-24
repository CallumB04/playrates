import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
    FEEDBACK_KIND_LABELS,
    FEEDBACK_KINDS,
    FEEDBACK_MESSAGE_MAX,
    FEEDBACK_SCORES,
    type FeedbackKind,
} from "@playrates/shared";
import { sendFeedback } from "../../api";
import { useNotify } from "../../contexts/NotificationContext";
import { cn } from "../../lib/cn";
import { memberMessage } from "../../lib/errorMessage";
import Button from "../ui/Button";
import DiscardPopup from "../ui/DiscardPopup";
import Field from "../ui/Field";
import { Textarea } from "../ui/Input";
import Popup from "../ui/Popup";
import SegmentedChoice from "../ui/SegmentedChoice";
import { useDiscardGuard } from "../ui/useDiscardGuard";

const KINDS = FEEDBACK_KINDS.map((value) => ({
    value,
    label: FEEDBACK_KIND_LABELS[value],
}));

/** 1 to 5, as radios, so the arrows move between them. */
const Score = ({
    value,
    onChange,
}: {
    value: number | null;
    onChange: (score: number) => void;
}) => {
    const name = useId();
    return (
        <fieldset>
            <legend className="text-body-sm font-medium text-content">
                How likely are you to recommend PlayRates to a friend?
            </legend>
            <div className="mt-2.5 grid grid-cols-5 gap-2">
                {FEEDBACK_SCORES.map((score) => (
                    <label
                        key={score}
                        className={cn(
                            "grid h-12 cursor-pointer place-items-center rounded-md border font-mono text-body font-semibold tabular-nums lift",
                            "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
                            value === score
                                ? "border-action bg-action text-action-ink"
                                : "border-subtle bg-surface-sunken text-content-secondary hover:border-strong hover:text-content"
                        )}
                    >
                        <input
                            type="radio"
                            name={name}
                            value={score}
                            checked={value === score}
                            onChange={() => onChange(score)}
                            className="sr-only"
                        />
                        {score}
                    </label>
                ))}
            </div>
            <div className="mt-1.5 flex justify-between text-label text-content-muted">
                <span>Not likely</span>
                <span>Very likely</span>
            </div>
        </fieldset>
    );
};

/** A score, a message or both. */
const FeedbackPopup = ({
    page,
    onClose,
}: {
    /** Where they were, sent along and said so. */
    page: string;
    onClose: () => void;
}) => {
    const titleId = useId();
    const formId = useId();
    const notify = useNotify();
    const [rating, setRating] = useState<number | null>(null);
    const [kind, setKind] = useState<FeedbackKind>("idea");
    const [message, setMessage] = useState("");
    const written = message.trim();
    const ready = rating !== null || written !== "";

    const send = useMutation({
        mutationFn: () =>
            sendFeedback({
                page,
                ...(rating !== null && { rating }),
                ...(written && { kind, message: written }),
            }),
        onSuccess: () => {
            notify("Thanks, that’s been sent.", "success");
            onClose();
        },
    });
    const guard = useDiscardGuard(ready, onClose);

    return (
        <Popup
            onClose={guard.requestClose}
            canClose={guard.canClose}
            titleId={titleId}
            width="w-full sm:max-w-md"
            title="Send feedback"
            footer={
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={guard.requestClose}
                        disabled={send.isPending}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        form={formId}
                        disabled={!ready || send.isPending}
                    >
                        {send.isPending ? "Sending…" : "Send"}
                    </Button>
                </div>
            }
        >
            <form
                id={formId}
                className="flex flex-col gap-5"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (ready) send.mutate();
                }}
            >
                <Score value={rating} onChange={setRating} />
                <div className="flex flex-col gap-3 border-t border-subtle pt-5">
                    <SegmentedChoice
                        label="What’s it about?"
                        segments={KINDS}
                        value={kind}
                        onChange={setKind}
                        fill
                        dense
                    />
                    <Field
                        label="Your message (optional)"
                        error={
                            send.isError
                                ? memberMessage(
                                      send.error,
                                      "Couldn’t send that. Try again in a moment."
                                  )
                                : undefined
                        }
                    >
                        {(a11y) => (
                            <Textarea
                                {...a11y}
                                rows={4}
                                maxLength={FEEDBACK_MESSAGE_MAX}
                                value={message}
                                onChange={(event) =>
                                    setMessage(event.target.value)
                                }
                            />
                        )}
                    </Field>
                </div>
                <p className="text-label break-words text-content-muted">
                    Only I see this, with your username and the page you’re on (
                    <span className="font-mono">{page}</span>).
                </p>
            </form>
            <DiscardPopup
                guard={guard}
                title="Discard your feedback?"
                body="What you’ve put here won’t be sent."
            />
        </Popup>
    );
};

export default FeedbackPopup;
