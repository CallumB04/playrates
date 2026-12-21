import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Gift } from "lucide-react";
import {
    WRAPPED_CLOSES_DAY,
    WRAPPED_MIN_GAMES,
    wrappedPath,
} from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { buttonClass } from "../../../components/ui/buttonClass";
import Button from "../../../components/ui/Button";
import ConfirmPopup from "../../../components/ui/ConfirmPopup";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    useAdminWrapped,
    usePublishWrapped,
} from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatDate } from "../../../lib/format";
import { wrappedState } from "../lib/wrappedState";

/**
 * The year's Wrapped, published by hand: until then only admins can see
 * it, so each year's can be changed and looked over first. Publishing puts
 * it on home pages and profiles and tells everyone at once; members who
 * qualify later are still told each evening until the window closes.
 */
const WrappedSection = () => {
    const { data: wrapped, isPending } = useAdminWrapped();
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
                                    : ". The news email hasn’t gone yet, and is tried again each evening."}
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

            <p className="text-body-sm text-content-secondary">
                Publishing puts it on everyone’s home page and profile, gives
                every member with at least {WRAPPED_MIN_GAMES} games this year,
                seen in the last 90 days, a notification, and emails everyone
                who gets news. Anyone who qualifies later is told each evening.
                It leaves home pages and profiles after {WRAPPED_CLOSES_DAY}{" "}
                January.
            </p>

            <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                    onClick={() => setConfirming(true)}
                    disabled={state !== "ready"}
                    className="w-full sm:w-auto"
                >
                    {state === "published"
                        ? "Published"
                        : `Publish Wrapped ${wrapped.year}`}
                </Button>
                {user && wrapped.open && (
                    <Link
                        to={wrappedPath(user.username, wrapped.year)}
                        className={buttonClass("secondary", "w-full sm:w-auto")}
                    >
                        Look over yours first
                        <ArrowUpRight size={16} aria-hidden />
                    </Link>
                )}
            </div>

            {confirming && (
                <ConfirmPopup
                    title={`Publish ${title}?`}
                    body="It goes on everyone’s home page and profile now, everyone with a Wrapped gets a notification, and everyone who gets news gets the email. It can’t be taken back."
                    confirmLabel="Publish"
                    tone="neutral"
                    isPending={publish.isPending}
                    onConfirm={() =>
                        publish.mutate(undefined, {
                            onSuccess: () => {
                                setConfirming(false);
                                notify(`${title} is out`, "success");
                            },
                            onError: () => {
                                setConfirming(false);
                                notify("It didn’t publish", "error");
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
