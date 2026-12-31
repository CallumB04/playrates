import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, X } from "lucide-react";
import { cardClass } from "../../../components/ui/cardClass";
import { Skeleton } from "../../../components/ui/Skeleton";
import { tagClass } from "../../../components/ui/tagClass";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import {
    useAdminAttention,
    useAdminHealth,
    useDismissJobFailure,
} from "../../../hooks/queries/useAdmin";
import SectionHeader from "../components/SectionHeader";
import { SeeAllModal } from "../components/SeeAll";
import { STATE } from "../health/healthState";
import { needsYou, type NeedsYouItem } from "../lib/attention";

const ITEM = cardClass(
    cn(
        "flex min-h-12 w-full cursor-pointer items-center gap-3 py-2 pl-3.5 text-left lift hover:border-strong hover:bg-surface-hover",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    ),
    { padding: "none" }
);

/** Across, by how many there are, so a row is never one short of full when
 *  it needn't be. */
const COLUMNS: Record<number, string> = {
    1: "",
    2: "sm:grid-cols-2",
    3: "sm:grid-cols-2 lg:grid-cols-3",
    5: "sm:grid-cols-2 lg:grid-cols-3",
    6: "sm:grid-cols-2 lg:grid-cols-3",
};

const Dot = ({ className }: { className: string }) => (
    // As wide as a count, so the words beside either line up.
    <span aria-hidden className="flex w-8 shrink-0 justify-center">
        <span className={cn("size-2.5 rounded-full", className)} />
    </span>
);

const Body = ({ item }: { item: NeedsYouItem }) => (
    <>
        {item.count === undefined ? (
            <Dot className={STATE[item.state ?? "slow"].dot} />
        ) : (
            <span
                className={tagClass(
                    item.key === "health" ? "live" : "brand",
                    "min-w-8 justify-center font-mono text-label tabular-nums"
                )}
            >
                {formatCount(item.count)}
            </span>
        )}
        <span className="min-w-0 flex-1 text-body-sm leading-snug font-medium text-content">
            {item.text}
        </span>
        {item.dismiss === undefined && (
            <ChevronRight
                size={16}
                aria-hidden
                className="shrink-0 text-content-muted"
            />
        )}
    </>
);

/** What a line gathers, each going to its own page. */
const Gathered = ({
    item: { count, items = [], text },
    onClose,
}: {
    item: NeedsYouItem;
    onClose: () => void;
}) => {
    const more = (count ?? items.length) - items.length;
    return (
        <SeeAllModal
            title={`${formatCount(count ?? items.length)} ${text}`}
            onClose={onClose}
        >
            <ul className="-mx-2">
                {items.map(({ key, text, detail, to }) => (
                    <li key={key}>
                        <Link
                            to={to}
                            className="flex min-h-11 flex-col justify-center rounded-sm px-2 py-2 lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                        >
                            <span className="truncate text-body-sm text-content">
                                {text}
                            </span>
                            <span className="text-label-sm text-content-muted">
                                {detail}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
            {more > 0 && (
                <p className="mt-2 text-label-sm text-content-muted">
                    And {formatCount(more)} older
                </p>
            )}
        </SeeAllModal>
    );
};

/**
 * The first thing the overview answers: is anything wrong, and what is
 * waiting. Each line goes to where it's dealt with; a system's state, or
 * the all-clear, opens the health check.
 */
const NeedsYou = ({ onHealth }: { onHealth: () => void }) => {
    const attention = useAdminAttention();
    const health = useAdminHealth();
    const { mutate: dismiss } = useDismissJobFailure();
    const [gathered, setGathered] = useState<NeedsYouItem | null>(null);
    const items = needsYou(attention.data, health.data);
    const loading = attention.isPending || health.isPending;
    const unknown =
        !loading && items.length === 0 && (attention.isError || health.isError);

    if (items.length === 0) {
        return loading ? (
            <Skeleton className="h-12 rounded-lg" />
        ) : (
            <button
                type="button"
                onClick={onHealth}
                aria-haspopup="dialog"
                className={cn(ITEM, "pr-3.5")}
            >
                <Dot className={unknown ? "bg-danger" : "bg-success"} />
                <span className="min-w-0 flex-1 text-body-sm font-medium text-content">
                    {unknown
                        ? "The API isn’t answering, so this can’t say."
                        : "Nothing needs you"}
                </span>
                <ChevronRight
                    size={16}
                    aria-hidden
                    className="shrink-0 text-content-muted"
                />
            </button>
        );
    }

    return (
        <section aria-labelledby="needs-you">
            <SectionHeader id="needs-you" title="Needs you" className="mb-3" />
            <ul
                className={cn(
                    "grid gap-2 sm:gap-3",
                    COLUMNS[items.length] ?? "sm:grid-cols-2 lg:grid-cols-4"
                )}
            >
                {items.map((item) => (
                    <li key={item.key} className="relative flex">
                        {item.to ? (
                            <Link
                                to={item.to}
                                className={cn(
                                    ITEM,
                                    // Clear of the cross, which sits over it.
                                    item.dismiss === undefined
                                        ? "pr-3.5"
                                        : "pr-12"
                                )}
                            >
                                <Body item={item} />
                            </Link>
                        ) : (
                            <button
                                type="button"
                                onClick={() =>
                                    item.items ? setGathered(item) : onHealth()
                                }
                                aria-haspopup="dialog"
                                className={cn(ITEM, "pr-3.5")}
                            >
                                <Body item={item} />
                            </button>
                        )}
                        {item.dismiss !== undefined && (
                            <button
                                type="button"
                                aria-label={`Dismiss: ${item.text}`}
                                onClick={() => dismiss(item.dismiss!)}
                                className="absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center rounded-r-lg text-content-muted lift hover:text-content focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                            >
                                <X size={16} aria-hidden />
                            </button>
                        )}
                    </li>
                ))}
            </ul>
            {gathered && (
                <Gathered item={gathered} onClose={() => setGathered(null)} />
            )}
        </section>
    );
};

export default NeedsYou;
