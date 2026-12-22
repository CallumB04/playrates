import { useLayoutEffect, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useOverflowFade } from "../../hooks/useOverflowFade";
import { formatCount } from "../../lib/format";
import { cn } from "../../lib/cn";
import { tabRowItemClass } from "./tabRowItemClass";

/** Shown on either end of the row while there are more tabs past it,
 *  and a tap there brings them in: a row that only scrolled, with
 *  nothing to say so, read as all there was. */
const More = ({
    side,
    onClick,
    until,
}: {
    side: "start" | "end";
    onClick: () => void;
    until?: string;
}) => {
    const Icon = side === "start" ? ChevronLeft : ChevronRight;
    return (
        <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={onClick}
            className={cn(
                "absolute inset-y-0 z-10 flex w-11 cursor-pointer items-center text-content-secondary",
                side === "start"
                    ? "left-0 justify-start"
                    : "right-0 justify-end",
                until
            )}
        >
            <Icon size={18} />
        </button>
    );
};

/**
 * A page's sections as one row of tabs over a rule, the chosen one barred
 * in brand. On a narrow screen the row scrolls, opening on the one you're
 * in, with an arrow at each end that has more past it.
 */
const TabRow = ({
    label,
    active,
    arrowsUntil = "lg:hidden",
    className,
    children,
}: {
    label: string;
    /** The chosen tab's key: the row brings it into view when it changes. */
    active: string;
    /** Where the arrows stop, once the row fits. Written out whole, so
     *  Tailwind finds it. */
    arrowsUntil?: string;
    className?: string;
    children: ReactNode;
}) => {
    // Long enough to fade the tab under the arrow at that end.
    const fade = useOverflowFade<HTMLDivElement>("56px");
    const { ref: rowRef, onScroll: measure } = fade;

    // The tab you're on brought into the row, without scrolling the page.
    useLayoutEffect(() => {
        const row = rowRef.current;
        const tab = row?.querySelector<HTMLElement>("[aria-current]");
        if (!row || !tab) return;
        row.scrollLeft =
            tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
        measure();
    }, [active, rowRef, measure]);

    const nudge = (by: number) =>
        rowRef.current?.scrollBy({
            left: by * (rowRef.current.clientWidth * 0.6),
            behavior: "smooth",
        });

    return (
        // min-w-0: in a grid or flex parent, the row would widen it to fit.
        <nav aria-label={label} className={cn("relative min-w-0", className)}>
            {fade.edges.start && (
                <More
                    side="start"
                    until={arrowsUntil}
                    onClick={() => nudge(-1)}
                />
            )}
            <div
                ref={rowRef}
                onScroll={measure}
                style={fade.style}
                className="[scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
            >
                {/* The rule runs inside the scroller, so the chosen tab's
                    bar can lie over it rather than be cut off above it. */}
                <div className="relative flex w-max min-w-full gap-1 before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-subtle">
                    {children}
                </div>
            </div>
            {fade.edges.end && (
                <More side="end" until={arrowsUntil} onClick={() => nudge(1)} />
            )}
        </nav>
    );
};

/** A tab that goes somewhere, so it has a URL and the back button steps
 *  between them. */
export const TabRowLink = ({
    to,
    end,
    children,
}: {
    to: string;
    end?: boolean;
    children: (active: boolean) => ReactNode;
}) => (
    <NavLink
        to={to}
        end={end}
        className={({ isActive }) => tabRowItemClass(isActive)}
    >
        {({ isActive }) => children(isActive)}
    </NavLink>
);

/** A tab that changes what this page shows. */
export const TabRowButton = ({
    active,
    onClick,
    children,
}: {
    active: boolean;
    onClick: () => void;
    children: ReactNode;
}) => (
    <button
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={onClick}
        className={cn(tabRowItemClass(active), "cursor-pointer")}
    >
        {children}
    </button>
);

/** A tab's name, trimmed to its capitals, as the count is, so the two
 *  centre on what the eye sees. */
export const TabLabel = ({ children }: { children: ReactNode }) => (
    <span className="cap-box">{children}</span>
);

/** How many are behind a tab. */
export const TabCount = ({
    value,
    active,
}: {
    value: number;
    active: boolean;
}) => (
    <span
        className={cn(
            "grid h-5 min-w-5 place-items-center rounded-xs px-1.5 font-mono text-[11px] tabular-nums transition-colors",
            active
                ? "bg-brand-subtle text-brand-text"
                : "bg-surface-sunken text-content-muted"
        )}
    >
        <span className="cap-box">{formatCount(value)}</span>
    </span>
);

export default TabRow;
