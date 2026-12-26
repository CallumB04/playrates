import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { cardClass } from "../../../components/ui/cardClass";
import { Skeleton } from "../../../components/ui/Skeleton";
import { tagClass } from "../../../components/ui/tagClass";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import {
    useAdminAttention,
    useAdminHealth,
} from "../../../hooks/queries/useAdmin";
import SectionHeader from "../components/SectionHeader";
import { STATE } from "../health/healthState";
import { needsYou, type NeedsYouItem } from "../lib/attention";

const ROW = cn(
    "flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left lift hover:bg-surface-hover sm:px-5",
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
);

const Dot = ({ className }: { className: string }) => (
    <span className="flex w-9 shrink-0 justify-center">
        <span aria-hidden className={cn("size-2.5 rounded-full", className)} />
    </span>
);

const Body = ({
    item,
    open,
}: {
    item: NeedsYouItem;
    /** For a row that opens in place, whether it has. */
    open?: boolean;
}) => (
    <>
        {item.count === undefined ? (
            <Dot className={STATE[item.state ?? "slow"].dot} />
        ) : (
            <span
                className={tagClass(
                    item.key === "health" ? "live" : "brand",
                    "min-w-9 justify-center font-mono text-label tabular-nums"
                )}
            >
                {formatCount(item.count)}
            </span>
        )}
        <span className="min-w-0 flex-1">
            <span className="block text-body-sm font-medium text-content">
                {item.text}
            </span>
            {item.detail && (
                <span className="block text-label-sm text-content-muted">
                    {item.detail}
                </span>
            )}
        </span>
        <ChevronRight
            size={16}
            aria-hidden
            className={cn(
                "shrink-0 text-content-muted transition-transform",
                open !== undefined && (open ? "-rotate-90" : "rotate-90")
            )}
        />
    </>
);

/** Many of one thing as a row that opens to list them, each going to its
 *  own page. */
const Gathered = ({
    item,
    items,
}: {
    item: NeedsYouItem;
    items: NonNullable<NeedsYouItem["items"]>;
}) => {
    const [open, setOpen] = useState(false);
    const id = useId();
    const more = (item.count ?? items.length) - items.length;
    return (
        <>
            <button
                type="button"
                onClick={() => setOpen((was) => !was)}
                aria-expanded={open}
                aria-controls={id}
                className={ROW}
            >
                <Body item={item} open={open} />
            </button>
            {open && (
                <ul
                    id={id}
                    // Cut mid-row, so a longer list looks like it scrolls.
                    className="max-h-86 overflow-y-auto border-t border-subtle bg-surface-sunken py-1"
                >
                    {items.map(({ key, text, detail, to }) => (
                        <li key={key}>
                            <Link
                                to={to}
                                className="flex min-h-11 flex-col justify-center py-2 pr-4 pl-16 lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:pr-5 sm:pl-17"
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
                    {more > 0 && (
                        <li className="py-2 pr-4 pl-16 text-label-sm text-content-muted sm:pl-17">
                            And {formatCount(more)} older
                        </li>
                    )}
                </ul>
            )}
        </>
    );
};

/**
 * The first thing the overview answers: is anything wrong, and what is
 * waiting. Each row goes to where it's dealt with; a system's state, or
 * the all-clear, opens the health check.
 */
const NeedsYou = ({ onHealth }: { onHealth: () => void }) => {
    const attention = useAdminAttention();
    const health = useAdminHealth();
    const items = needsYou(attention.data, health.data);
    const loading = attention.isPending || health.isPending;
    const unknown =
        !loading && items.length === 0 && (attention.isError || health.isError);

    return (
        <section aria-labelledby="needs-you">
            <SectionHeader id="needs-you" title="Needs you" />
            {loading && items.length === 0 ? (
                <Skeleton className="h-14 rounded-lg" />
            ) : (
                <ul
                    className={cardClass(
                        "divide-y divide-subtle overflow-hidden",
                        { padding: "none" }
                    )}
                >
                    {items.length === 0 ? (
                        <li>
                            <button
                                type="button"
                                onClick={onHealth}
                                aria-haspopup="dialog"
                                className={ROW}
                            >
                                <Dot
                                    className={
                                        unknown ? "bg-danger" : "bg-success"
                                    }
                                />
                                <span className="min-w-0 flex-1 text-body-sm text-content-secondary">
                                    {unknown
                                        ? "The API isn’t answering, so this can’t say."
                                        : "Nothing needs you. Everything is answering."}
                                </span>
                                <ChevronRight
                                    size={16}
                                    aria-hidden
                                    className="shrink-0 text-content-muted"
                                />
                            </button>
                        </li>
                    ) : (
                        items.map((item) => (
                            <li key={item.key}>
                                {item.items ? (
                                    <Gathered item={item} items={item.items} />
                                ) : item.to ? (
                                    <Link to={item.to} className={ROW}>
                                        <Body item={item} />
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={onHealth}
                                        aria-haspopup="dialog"
                                        className={ROW}
                                    >
                                        <Body item={item} />
                                    </button>
                                )}
                            </li>
                        ))
                    )}
                </ul>
            )}
        </section>
    );
};

export default NeedsYou;
