import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Gift } from "lucide-react";
import { wrappedPath } from "@playrates/shared";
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
            className={cardClass("flex max-w-2xl flex-col gap-4")}
        >
            <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-surface-sunken text-brand-text">
                    <Gift size={18} aria-hidden />
                </span>
                <div className="flex min-w-0 flex-col gap-1">
                    <h2
                        id="wrapped-heading"
                        className="text-body font-semibold text-content"
                    >
                        {title}
                    </h2>
                    <p className="inline-flex items-center gap-1.5 text-body-sm">
                        <span
                            aria-hidden
                            className={cn(
                                "size-1.5 shrink-0 rounded-full",
                                state === "published"
                                    ? "bg-success"
                                    : "bg-warning"
                            )}
                        />
                        {state === "published" ? (
                            <span className="text-content-secondary">
                                Published {formatDate(wrapped.publishedAt)}
                                {wrapped.emailed
                                    ? ", with the news email."
                                    : ". The news email hasn’t gone."}
                            </span>
                        ) : state === "ready" ? (
                            <span className="font-medium text-warning">
                                Not published yet. Only admins can see it.
                            </span>
                        ) : (
                            <span className="font-medium text-warning">
                                Not published yet. It can be published from{" "}
                                {formatDate(`${wrapped.opensOn}T12:00:00Z`)}.
                            </span>
                        )}
                    </p>
                </div>
            </div>

            <WrappedReach wrapped={wrapped} />

            <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                    onClick={() => setConfirming(true)}
                    disabled={state !== "ready" && !unsent}
                    className="w-full sm:w-auto"
                >
                    {unsent
                        ? "Send the email"
                        : state === "published"
                          ? "Published"
                          : `Publish Wrapped ${wrapped.year}`}
                </Button>
                {user && wrapped.open && (
                    <Link
                        to={wrappedPath(user.username, wrapped.year)}
                        className={buttonClass("secondary", "w-full sm:w-auto")}
                    >
                        {state === "published"
                            ? "Look at yours"
                            : "Look over yours first"}
                        <ArrowUpRight size={16} aria-hidden />
                    </Link>
                )}
            </div>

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
