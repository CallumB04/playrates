import { useLayoutEffect } from "react";
import { NavLink } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ProfileView } from "@playrates/shared";
import { useOverflowFade } from "../../../hooks/useOverflowFade";
import { profilePath } from "../../../lib/profilePaths";
import { formatCount, plural } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import type { ProfileTab } from "../lib/profileViews";

const TABS: { tab: ProfileTab; label: string }[] = [
    { tab: "profile", label: "Profile" },
    { tab: "games", label: "Games" },
    { tab: "reviews", label: "Reviews" },
    { tab: "lists", label: "Lists" },
    { tab: "badges", label: "Badges" },
    { tab: "community", label: "Community" },
    { tab: "friends", label: "Friends" },
];

interface ProfileNavProps {
    username: string;
    active: ProfileTab;
    /** How many are behind each view, once known. The profile has none. */
    counts: Partial<Record<ProfileView, number>>;
    /** Friend requests waiting on the owner. Only ever set on your own. */
    requestCount?: number;
}

const pathOf = (username: string, tab: ProfileTab) =>
    profilePath(username, tab === "profile" ? undefined : tab);

const RequestsDot = ({ count }: { count: number }) => (
    <>
        <span aria-hidden className="size-1.5 rounded-full bg-brand" />
        <span className="sr-only">
            , {formatCount(count)} {plural(count, "request")} waiting
        </span>
    </>
);

/** Shown on either end of the row while there are more tabs past it,
 *  and a tap there brings them in: a row that only scrolled, with
 *  nothing to say so, read as all there was. */
const More = ({
    side,
    onClick,
}: {
    side: "start" | "end";
    onClick: () => void;
}) => {
    const Icon = side === "start" ? ChevronLeft : ChevronRight;
    return (
        <button
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={onClick}
            className={cn(
                "absolute inset-y-0 z-10 flex w-11 cursor-pointer items-center text-content-secondary lg:hidden",
                side === "start"
                    ? "left-0 justify-start"
                    : "right-0 justify-end"
            )}
        >
            <Icon size={18} />
        </button>
    );
};

/** The views of one profile, as one row of tabs at every width. Links
 *  rather than tabs, so each has a URL to share and the back button steps
 *  between them. On a narrow screen the row scrolls, opening on the view
 *  you're in. */
const ProfileNav = ({
    username,
    active,
    counts,
    requestCount = 0,
}: ProfileNavProps) => {
    // Long enough to fade the tab under the arrow at that end.
    const fade = useOverflowFade<HTMLDivElement>("56px");
    const countOf = (tab: ProfileTab) =>
        tab === "profile" ? undefined : counts[tab];

    const { ref: rowRef, onScroll: measure } = fade;
    // The view you're in brought into the row, without scrolling the page.
    useLayoutEffect(() => {
        const row = rowRef.current;
        const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
        if (!row || !tab) return;
        row.scrollLeft =
            tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
        measure();
    }, [active, rowRef, measure]);

    const nudge = (by: number) =>
        fade.ref.current?.scrollBy({
            left: by * (fade.ref.current.clientWidth * 0.6),
            behavior: "smooth",
        });

    return (
        <nav aria-label="Profile" className="relative">
            {fade.edges.start && (
                <More side="start" onClick={() => nudge(-1)} />
            )}
            <div
                ref={fade.ref}
                onScroll={fade.onScroll}
                style={fade.style}
                className="[scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
            >
                {/* The rule runs inside the scroller, so the chosen tab's
                    bar can lie over it rather than be cut off above it. */}
                <div className="relative flex w-max min-w-full gap-1 before:absolute before:inset-x-0 before:bottom-0 before:h-px before:bg-subtle">
                    {TABS.map(({ tab, label }) => {
                        const count = countOf(tab);
                        const flagged = tab === "friends" && requestCount > 0;
                        return (
                            <NavLink
                                key={tab}
                                to={pathOf(username, tab)}
                                end
                                className={({ isActive }) =>
                                    cn(
                                        "group relative flex min-h-12 shrink-0 items-center gap-2 px-3 text-body-sm whitespace-nowrap transition-colors sm:px-4 lg:min-h-11",
                                        // The bar, over the rule: the chosen
                                        // one in brand, a hint of it on hover.
                                        "after:absolute after:inset-x-3 after:bottom-0 after:z-10 after:h-0.5 after:rounded-full after:transition-colors sm:after:inset-x-4",
                                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                                        isActive
                                            ? "font-medium text-content after:bg-brand"
                                            : "text-content-secondary after:bg-transparent hover:text-content hover:after:bg-strong"
                                    )
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        {/* Trimmed to its capitals, as the
                                            count is, so the two centre on
                                            what the eye sees. */}
                                        <span className="cap-box">{label}</span>
                                        {count !== undefined && (
                                            <span
                                                className={cn(
                                                    "grid h-5 min-w-5 place-items-center rounded-xs px-1.5 font-mono text-[11px] tabular-nums transition-colors",
                                                    isActive
                                                        ? "bg-brand-subtle text-brand-text"
                                                        : "bg-surface-sunken text-content-muted"
                                                )}
                                            >
                                                <span className="cap-box">
                                                    {formatCount(count)}
                                                </span>
                                            </span>
                                        )}
                                        {flagged && (
                                            <RequestsDot count={requestCount} />
                                        )}
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </div>
            </div>
            {fade.edges.end && <More side="end" onClick={() => nudge(1)} />}
        </nav>
    );
};

export default ProfileNav;
