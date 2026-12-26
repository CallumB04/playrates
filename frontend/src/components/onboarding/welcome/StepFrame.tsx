import type { ReactNode } from "react";
import Button from "../../ui/Button";
import XpLabel from "../../journey/XpLabel";

interface StepFrameProps {
    titleId: string;
    title: string;
    lead?: ReactNode;
    /** Held under the heading as the rest scrolls: a search, a tip. */
    pinned?: ReactNode;
    children?: ReactNode;
    /** What doing it is worth, said beside the way on. */
    reward?: ReactNode;
    /** The way on: Continue, or what this step's Continue does. */
    primary: ReactNode;
    /** "Skip for now": it waits on home, so it's never gone for good. */
    onSkip?: () => void;
    /** What Skip says, when it says more than skipping. */
    skipLabel?: string;
    busy?: boolean;
}

/**
 * One step of the welcome, filling the popup: one question and a line
 * under it at the top, the way on at the foot, and only what's between
 * them scrolling, so neither ever goes out of reach.
 */
const StepFrame = ({
    titleId,
    title,
    lead,
    pinned,
    children,
    reward,
    primary,
    onSkip,
    skipLabel = "Skip for now",
    busy = false,
}: StepFrameProps) => (
    // Below tall (200% zoom on a laptop, a phone on its side) the whole
    // step scrolls: pinned top and foot left the list a 150px strip.
    <div className="-mx-4 -mb-4 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain sm:-mx-6 sm:-mb-6 tall:overflow-visible">
        <div className="shrink-0 px-4 sm:px-6">
            <h2
                id={titleId}
                // Focused on each new step, so a screen reader hears it.
                tabIndex={-1}
                className="font-display text-section leading-tight text-content outline-none sm:text-2xl sm:leading-tight"
            >
                {title}
            </h2>
            {lead && (
                <p className="mt-1.5 text-body-sm text-content-secondary">
                    {lead}
                </p>
            )}
            {pinned && <div className="mt-4 flex flex-col gap-3">{pinned}</div>}
        </div>
        {/* Room round the edge for a ring on what's chosen, which the
            scroll would otherwise clip. */}
        <div className="mt-4 flex shrink-0 flex-col gap-4 px-4 pt-1 pb-4 sm:px-6 tall:min-h-0 tall:flex-1 tall:shrink tall:overflow-y-auto tall:overscroll-contain">
            {children}
        </div>
        <div className="flex shrink-0 items-center gap-2 border-t border-subtle px-4 pt-3 pb-[calc(--spacing(3)+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
            <XpLabel className="mr-auto min-w-0">{reward}</XpLabel>
            {onSkip && (
                <Button
                    variant="ghost"
                    onClick={onSkip}
                    disabled={busy}
                    // On one line: at 375px it broke in two beside the XP.
                    className="shrink-0 whitespace-nowrap max-sm:min-h-11 max-sm:px-3"
                >
                    {skipLabel}
                </Button>
            )}
            {primary}
        </div>
    </div>
);

export default StepFrame;
