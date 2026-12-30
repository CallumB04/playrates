import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { WRAPPED_CLOSES_DAY, wrappedPath } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { buttonClass } from "../../../components/ui/buttonClass";
import Button from "../../../components/ui/Button";
import ConfirmPopup from "../../../components/ui/ConfirmPopup";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    useAdminWrapped,
    useAdminWrappedAudience,
    usePublishWrapped,
} from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatCountOf, formatDate } from "../../../lib/format";
import { wrappedState } from "../lib/wrappedState";
import WrappedReach from "./WrappedReach";

/**
 * The year's Wrapped, published by hand: until then only admins can see
 * it, so each year's can be changed and looked over first. Publishing puts
 * it on home pages and profiles and tells people at once, and only then.
 */
const WrappedSection = () => {
    const { data: wrapped, isPending } = useAdminWrapped();
    const { data: reach } = useAdminWrappedAudience();
    const publish = usePublishWrapped();
    const notify = useNotify();
    const { user } = useAuth();
    const [confirming, setConfirming] = useState(false);

    if (isPending || !wrapped) {
        return (
            <section className={cardClass("flex flex-col gap-3")}>
                <TextSkeleton lines={3} />
            </section>
        );
    }

    const state = wrappedState(wrapped);
    const title = `PlayRates Wrapped ${wrapped.year}`;
    // Published, but the email failed. Nothing sends it but this button.
    const unsent = state === "published" && wrapped.open && !wrapped.emailed;
    const emailCount = reach
        ? formatCountOf(reach.emailed.length, "member gets", "members get")
        : null;

    return (
        <section
            aria-labelledby="wrapped-heading"
            className={cardClass("flex flex-col overflow-hidden", {
                padding: "none",
            })}
        >
            <header className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h2
                        id="wrapped-heading"
                        className="font-display text-heading text-content"
                    >
                        Wrapped {wrapped.year}
                    </h2>
                    <p className="inline-flex items-center gap-1.5 text-body-sm text-content-secondary">
                        <span
                            aria-hidden
                            className={cn(
                                "size-1.5 shrink-0 rounded-full",
                                state === "published"
                                    ? "bg-success"
                                    : "bg-warning"
                            )}
                        />
                        {state === "published"
                            ? `Published ${formatDate(wrapped.publishedAt)}`
                            : state === "ready"
                              ? "Not published"
                              : `Opens ${formatDate(`${wrapped.opensOn}T12:00:00Z`)}`}
                    </p>
                </div>
                <div className="flex gap-2 max-sm:*:flex-1">
                    {user && wrapped.open && (
                        <Link
                            to={wrappedPath(user.username, wrapped.year)}
                            className={buttonClass("secondary")}
                        >
                            See yours
                            <ArrowUpRight size={16} aria-hidden />
                        </Link>
                    )}
                    {(state !== "published" || unsent) && (
                        <Button
                            onClick={() => setConfirming(true)}
                            disabled={state !== "ready" && !unsent}
                        >
                            {unsent ? "Send the email" : "Publish"}
                        </Button>
                    )}
                </div>
            </header>

            <WrappedReach wrapped={wrapped} />

            {reach && (
                <p className="px-4 py-3 text-label text-content-muted sm:px-5">
                    {formatCountOf(reach.members, "member")} · on home pages
                    until {WRAPPED_CLOSES_DAY} January
                </p>
            )}

            {confirming && (
                <ConfirmPopup
                    title={unsent ? `Email ${title}?` : `Publish ${title}?`}
                    body={`${
                        unsent
                            ? `${emailCount ?? "Everyone with news emails on gets"} the email, right away.`
                            : reach
                              ? `${formatCountOf(reach.notified.length, "member gets", "members get")} a notification and ${emailCount} the email, right away.`
                              : "Everyone with a Wrapped gets a notification and everyone with news emails on gets the email, right away."
                    } It can’t be taken back.`}
                    confirmLabel={unsent ? "Send" : "Publish"}
                    tone="neutral"
                    isPending={publish.isPending}
                    onConfirm={() =>
                        publish.mutate(undefined, {
                            onSuccess: (after) => {
                                setConfirming(false);
                                if (after.emailed) {
                                    notify(
                                        unsent
                                            ? "Email sent"
                                            : `${title} is out`,
                                        "success"
                                    );
                                } else {
                                    notify("The email didn’t send", "error");
                                }
                            },
                            onError: () => {
                                setConfirming(false);
                                notify(
                                    unsent
                                        ? "The email didn’t send"
                                        : "It didn’t publish",
                                    "error"
                                );
                            },
                        })
                    }
                    onClose={() => setConfirming(false)}
                />
            )}
        </section>
    );
};

export default WrappedSection;
