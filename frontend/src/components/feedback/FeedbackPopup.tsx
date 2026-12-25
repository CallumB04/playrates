import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Angry, Frown, Laugh, Meh, Smile, type LucideIcon } from "lucide-react";
import { FEEDBACK_MESSAGE_MAX, FEEDBACK_SCORES } from "@playrates/shared";
import { sendFeedback } from "../../api";
import { useNotify } from "../../contexts/NotificationContext";
import { cn } from "../../lib/cn";
import { memberMessage } from "../../lib/errorMessage";
import Button from "../ui/Button";
import DiscardPopup from "../ui/DiscardPopup";
import Field from "../ui/Field";
import { Textarea } from "../ui/Input";
import Popup from "../ui/Popup";
import { useDiscardGuard } from "../ui/useDiscardGuard";

type FeedbackScore = (typeof FEEDBACK_SCORES)[number];

/** 1 to 5 as faces, each in its own colour once picked. */
const FACES: Record<
    FeedbackScore,
    { icon: LucideIcon; label: string; picked: string }
> = {
    1: { icon: Angry, label: "Not at all likely", picked: "text-danger" },
    2: { icon: Frown, label: "Not very likely", picked: "text-warning-strong" },
    3: { icon: Meh, label: "Not sure", picked: "text-gold" },
    4: { icon: Smile, label: "Likely", picked: "text-success" },
    5: { icon: Laugh, label: "Very likely", picked: "text-success" },
};

/** The faces are radios, so the arrows move between them. */
const Score = ({
    value,
    onChange,
}: {
    value: FeedbackScore | null;
    onChange: (score: FeedbackScore) => void;
}) => {
    const name = useId();
    return (
        <fieldset>
            <legend className="text-body-sm font-medium text-content">
                How likely are you to recommend PlayRates to a friend?
            </legend>
            <div className="mt-3 flex justify-between gap-1">
                {FEEDBACK_SCORES.map((score) => {
                    const { icon: Face, label, picked } = FACES[score];
                    return (
                        <label
                            key={score}
                            title={label}
                            className={cn(
                                "grid size-14 cursor-pointer place-items-center rounded-md lift",
                                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand",
                                value === score
                                    ? cn("bg-surface-hover", picked)
                                    : "text-content-muted hover:text-content"
                            )}
                        >
                            <input
                                type="radio"
                                name={name}
                                value={score}
                                checked={value === score}
                                onChange={() => onChange(score)}
                                aria-label={label}
                                className="sr-only"
                            />
                            <Face
                                size={38}
                                strokeWidth={value === score ? 2 : 1.5}
                                aria-hidden
                            />
                        </label>
                    );
                })}
            </div>
        </fieldset>
    );
};

/** A score, a message or both. */
const FeedbackPopup = ({
    page,
    onClose,
}: {
    /** Where they were, sent along; the privacy policy says so. */
    page: string;
    onClose: () => void;
}) => {
    const titleId = useId();
    const formId = useId();
    const notify = useNotify();
    const [rating, setRating] = useState<FeedbackScore | null>(null);
    const [message, setMessage] = useState("");
    const written = message.trim();
    const ready = rating !== null || written !== "";

    const send = useMutation({
        mutationFn: () =>
            sendFeedback({
                page,
                ...(rating !== null && { rating }),
                ...(written && { message: written }),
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
                            onChange={(event) => setMessage(event.target.value)}
                        />
                    )}
                </Field>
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
