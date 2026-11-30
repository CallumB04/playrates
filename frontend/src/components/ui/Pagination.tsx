import type { PaginationState } from "../../hooks/usePagination";
import { ELLIPSIS, pageRange } from "../../lib/pageRange";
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
    "lift grid place-items-center min-h-11 min-w-11 rounded-sm border px-2 text-center font-mono text-[12px] font-medium " +
    "sm:min-h-0 sm:min-w-[36px] sm:block sm:py-2 " +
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
    if (pageCount <= 1) return null;

    const go = (fn: () => void) => () => {
        fn();
        // Instant, as Back and Forward are: the new page is already there.
        if (scrollToTop) window.scrollTo({ top: 0, behavior: "instant" });
    };

    return (
        <nav
            aria-label="Pagination"
            /* Wraps: a six-digit last page pushed "next" off screen at 375px.
               A phone shows the current page alone between the ends, so the
               rest stays on one line at 320px. */
            className={cn("flex flex-wrap gap-[3px]", className)}
        >
            <button
                type="button"
                onClick={go(prev)}
                disabled={!canPrev}
                aria-label="Previous page"
                className={cn(SLOT, STEP)}
            >
                ‹
            </button>

            {pageRange(page, pageCount, isPhone ? 0 : 1).map((slot, i) =>
                slot === ELLIPSIS ? (
                    <span
                        key={`gap-${i}`}
                        aria-hidden="true"
                        // Narrower on a phone: nothing to tap, so no 44px.
                        className={cn(
                            SLOT,
                            "border-transparent text-content-muted max-sm:min-w-5 max-sm:px-0"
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

            <button
                type="button"
                onClick={go(next)}
                disabled={!canNext}
                aria-label="Next page"
                className={cn(SLOT, STEP)}
            >
                ›
            </button>
        </nav>
    );
};

export default Pagination;
