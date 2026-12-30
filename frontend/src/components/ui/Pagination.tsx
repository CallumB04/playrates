import {
    ChevronFirst,
    ChevronLast,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";
import type { PaginationState } from "../../hooks/usePagination";
import type { IconComponent } from "../../lib/icons";
import { ELLIPSIS, pageRange, pageWindow } from "../../lib/pageRange";
import { formatCount } from "../../lib/format";
import { cn } from "../../lib/cn";
import { BREAKPOINT, useMediaQuery } from "../../hooks/useMediaQuery";

interface PaginationProps {
    pagination: PaginationState;
    /** Off inside a popup, where the page behind it shouldn't move. */
    scrollToTop?: boolean;
    className?: string;
}

const SLOT =
    "lift grid place-items-center min-h-11 min-w-11 rounded-sm border px-2 text-center font-mono text-label-sm font-medium " +
    "sm:min-h-0 sm:min-w-[36px] sm:py-2 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const STEP =
    "border-subtle bg-surface-raised text-content-secondary hover:-translate-y-px hover:border-strong hover:text-content " +
    "disabled:border-subtle disabled:bg-transparent disabled:text-content-muted disabled:opacity-60";

/** "Showing 1–28 of 184,662" — the range this page actually covers. */
export const PaginationSummary = ({
    pagination: { page, perPage, total },
    className,
}: {
    pagination: PaginationState;
    className?: string;
}) => {
    if (total === 0) return null;
    const first = (page - 1) * perPage + 1;
    const last = Math.min(page * perPage, total);
    return (
        <p className={cn("text-label text-content-muted", className)}>
            Showing {formatCount(first)}–{formatCount(last)} of{" "}
            {formatCount(total)}
        </p>
    );
};

const Pagination = ({
    pagination,
    scrollToTop = true,
    className,
}: PaginationProps) => {
    const { page, pageCount, canPrev, canNext, next, prev, setPage } =
        pagination;
    const isPhone = !useMediaQuery(BREAKPOINT.sm);
    // Seven 44px slots need 326px: below that, the current page alone.
    const roomy = useMediaQuery("(min-width: 22.5rem)");
    if (pageCount <= 1) return null;

    const go = (fn: () => void) => () => {
        fn();
        // Instant, as Back and Forward are: the new page is already there.
        if (scrollToTop) window.scrollTo({ top: 0, behavior: "instant" });
    };

    const arrow = (
        label: string,
        Icon: IconComponent,
        enabled: boolean,
        onClick: () => void
    ) => (
        <button
            type="button"
            onClick={go(onClick)}
            disabled={!enabled}
            aria-label={label}
            className={cn(SLOT, STEP)}
        >
            <Icon size={14} strokeWidth={2.25} aria-hidden />
        </button>
    );

    // The end arrows reach the ends, so a phone spends its room on the
    // pages around this one rather than on "1 …" and "… 20".
    const slots = isPhone
        ? pageWindow(page, pageCount, roomy ? 3 : 1)
        : pageRange(page, pageCount, 1);

    return (
        <nav
            aria-label="Pagination"
            // Wraps rather than running off the edge if a long page number
            // outgrows the row.
            className={cn("flex flex-wrap gap-[3px]", className)}
        >
            {arrow("First page", ChevronFirst, canPrev, () => setPage(1))}
            {arrow("Previous page", ChevronLeft, canPrev, prev)}

            {slots.map((slot, i) =>
                slot === ELLIPSIS ? (
                    <span
                        key={`gap-${i}`}
                        aria-hidden="true"
                        className={cn(
                            SLOT,
                            "border-transparent text-content-muted"
                        )}
                    >
                        {ELLIPSIS}
                    </span>
                ) : (
                    <button
                        key={slot}
                        type="button"
                        onClick={go(() => setPage(slot))}
                        aria-label={`Page ${slot}`}
                        aria-current={slot === page ? "page" : undefined}
                        className={cn(
                            SLOT,
                            slot === page
                                ? "border-action-edge bg-action text-action-ink shadow-solid"
                                : STEP
                        )}
                    >
                        {formatCount(slot)}
                    </button>
                )
            )}

            {arrow("Next page", ChevronRight, canNext, next)}
            {arrow("Last page", ChevronLast, canNext, () => setPage(pageCount))}
        </nav>
    );
};

export default Pagination;
