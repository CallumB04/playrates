import type { ReactNode } from "react";
import { X } from "lucide-react";
import { igdbSized } from "@playrates/shared";
import BrandPattern from "./BrandPattern";
import Modal from "./Modal";
import { BREAKPOINT, useMediaQuery } from "../../hooks/useMediaQuery";
import { cn } from "../../lib/cn";

export interface PopupProps {
    onClose: () => void;
    titleId: string;
    title?: ReactNode;
    /** Over the title: where this sits, what it's worth. */
    eyebrow?: ReactNode;
    /** Under the title, a line on what to do. */
    blurb?: ReactNode;
    /** A game's wide art, or the art its step card shows. Only for a popup
     *  about one game; the rest go without. */
    art?: string | null;
    /** A game's cover, beside the title of a popup about that game. */
    cover?: string | null;
    /** A top of its own in place of all of the above, edge to edge over
     *  dark art, with the element `titleId` names inside it. */
    hero?: ReactNode;
    /** Red words for something that can't be undone; plain for no pattern,
     *  where the popup's own content is the picture. */
    tone?: "brand" | "danger" | "plain";
    /** Under the heading and held with it, like the log editor's tabs. */
    tabs?: ReactNode;
    /** The way out. */
    footer?: ReactNode;
    /** The popup's width from sm up. */
    width?: string;
    /** For a long form: the footer stays put while it scrolls. */
    long?: boolean;
    /** Nearly the whole screen on a phone, whatever it holds, and above
     *  the keyboard: for a form with a lot to it. */
    full?: boolean;
    /** False for the one popup that has to be answered, choosing a
     *  username: no close button. */
    closable?: boolean;
    /** Asked before Escape, the backdrop or a swipe closes it: false keeps
     *  it open, for one that asks first whether to lose what's in it. */
    canClose?: () => boolean;
    children?: ReactNode;
}

const Close = ({
    onClose,
    className,
}: {
    onClose: () => void;
    className?: string;
}) => (
    <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className={cn(
            "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors duration-200 before:absolute before:-inset-1 before:content-['']",
            className
        )}
    >
        <X size={18} aria-hidden />
    </button>
);

/**
 * Every popup's frame, so a confirm, a step and the log editor read as
 * parts of one thing: the heading, the close, the colour and the way out
 * drawn the same, whatever the popup holds. A bottom sheet on a phone.
 */
const Popup = (props: PopupProps) => (
    <Modal
        onClose={props.onClose}
        labelledBy={props.titleId}
        showCloseButton={false}
        grabbable={props.closable !== false}
        canClose={props.canClose}
        grabOverArt={!!props.art || !!props.hero}
        full={props.full}
        className={cn(
            props.width ?? "w-full sm:max-w-lg",
            "p-0! sm:rounded-xl! sm:p-0!",
            // Its foot is held to the bottom however little is in it.
            props.full && "flex flex-col"
        )}
    >
        <Frame {...props} />
    </Modal>
);

/* The art leads: a game's, or the art its step card shows, fading into
   the panel under the title. A popup with no picture has PlayRates' own
   pattern faint in its corner instead; one that deletes something is flat. */
const Frame = ({
    onClose,
    titleId,
    title,
    eyebrow,
    blurb,
    art,
    cover,
    hero,
    tone = "brand",
    tabs,
    footer,
    long,
    full,
    closable = true,
    children,
}: PopupProps) => {
    // On a phone the grab bar is the way out, so the X goes.
    const wide = useMediaQuery(BREAKPOINT.sm);
    return (
        <div
            className={cn(
                "relative isolate",
                full && "flex flex-auto shrink-0 flex-col"
            )}
        >
            {!art && !hero && tone === "brand" && (
                /* Clipped to the frame: in a popup shorter than the pattern,
               a confirm, it lengthened the panel's scroll and the sheet
               scrolled over nothing. */
                <span
                    aria-hidden
                    data-testid="popup-pattern"
                    className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
                >
                    <span className="absolute top-0 right-0 h-24 w-3/4 overflow-hidden popup-pattern">
                        {/* Twenty whole logos, held to the right, so none is
                        cut off at the corner whatever the popup's width. */}
                        <span className="absolute inset-y-0 right-0 w-[960px]">
                            <BrandPattern
                                cell={48}
                                lit="none"
                                className="brand-ground-faint"
                            />
                        </span>
                    </span>
                </span>
            )}
            {hero && (
                <div className="relative">
                    {hero}
                    {closable && wide && (
                        <Close
                            onClose={onClose}
                            className="absolute top-4 right-4 z-10 bg-media-scrim-strong text-content-on-media backdrop-blur-md hover:bg-overlay-chip-light"
                        />
                    )}
                </div>
            )}
            {/* Over the hero, whose art can run on a little under what follows. */}
            {hero && tabs && (
                <div className="relative px-5 sm:px-7">{tabs}</div>
            )}
            {!hero && (
                <header
                    className={cn(
                        "relative isolate px-5 sm:px-7",
                        art ? "overflow-hidden pt-24 sm:pt-32" : "pt-6 sm:pt-8",
                        tabs ? "pb-0" : "pb-4 sm:pb-5"
                    )}
                >
                    {art && (
                        <>
                            {/* Taller than the header, its top clipped off: many
                        screenshots are letterboxed, and a phone's header
                        crops too little of one to lose the bar. The foot
                        has the fade over it already. */}
                            <img
                                src={igdbSized(art, "screenshot_big")}
                                alt=""
                                className="absolute inset-x-0 -top-[15%] -z-20 h-[115%] w-full object-cover"
                            />
                            <span
                                aria-hidden
                                className="absolute inset-0 -z-10 bg-linear-to-t from-surface-raised from-25% via-surface-raised/75 to-surface-raised/10"
                            />
                        </>
                    )}
                    <div className="flex items-end gap-4 pr-10">
                        {cover && (
                            <img
                                src={igdbSized(cover, "cover_big")}
                                alt={typeof title === "string" ? title : ""}
                                className="aspect-3/4 w-14 shrink-0 rounded-md object-cover shadow-cover ring-1 ring-white/10 sm:w-20"
                            />
                        )}
                        <div className="min-w-0 flex-1">
                            {eyebrow && (
                                <p className="text-label-sm text-content-secondary">
                                    {eyebrow}
                                </p>
                            )}
                            <h2
                                id={titleId}
                                className={cn(
                                    "mt-0.5 font-display leading-tight",
                                    art
                                        ? "text-2xl sm:text-3xl"
                                        : "text-section sm:text-2xl",
                                    tone === "danger"
                                        ? "text-danger"
                                        : "text-content"
                                )}
                            >
                                {title}
                            </h2>
                            {blurb && (
                                <div className="mt-1.5 text-body-sm text-content-secondary">
                                    {blurb}
                                </div>
                            )}
                        </div>
                    </div>
                    {tabs && <div className="mt-3">{tabs}</div>}
                    {closable && wide && (
                        <Close
                            onClose={onClose}
                            className={cn(
                                "absolute top-3 right-3 sm:top-4 sm:right-4",
                                art
                                    ? "bg-media-scrim-strong text-content-on-media backdrop-blur-md hover:bg-overlay-chip-light"
                                    : "text-content-muted hover:bg-surface-hover hover:text-content"
                            )}
                        />
                    )}
                </header>
            )}
            {children && (
                <div
                    className={cn(
                        "px-5 sm:px-7",
                        !!hero && "relative",
                        !!tabs && "border-t border-subtle",
                        long ? "py-5" : "pb-5",
                        full && "flex-1"
                    )}
                >
                    {children}
                </div>
            )}
            {footer && (
                <footer
                    className={cn(
                        "px-5 pt-3 pb-[calc(--spacing(5)+env(safe-area-inset-bottom))] sm:px-7 sm:pb-6",
                        // Pinned only where there's a form to scroll past it,
                        // and the height to spare.
                        long &&
                            "border-t border-subtle sm:py-4 tall:sticky tall:bottom-0 tall:z-10 tall:bg-surface-raised/90 tall:backdrop-blur-md",
                        full && "bg-surface-raised!"
                    )}
                >
                    {footer}
                </footer>
            )}
        </div>
    );
};

export default Popup;
