import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import ClosePopupIcon from "../ClosePopupIcon";
import { useExit } from "../../hooks/useExit";
import { useOverlay } from "../../hooks/useOverlay";
import { useKeyboardView } from "../../hooks/useKeyboardView";
import { useInertApp } from "../../hooks/useInertApp";
import { BREAKPOINT, useMediaQuery } from "../../hooks/useMediaQuery";
import { SHEET_HANDLE, useSheetDrag } from "../../hooks/useSheetDrag";
import { cn } from "../../lib/cn";

interface ModalProps {
    onClose: () => void;
    children: ReactNode;
    /** Extra classes for the panel, e.g. its width. */
    className?: string;
    /** Set false for the few popups that render their own close control. */
    showCloseButton?: boolean;
    /** The id of its heading: a dialog without a name is announced as
     *  nothing at all. */
    labelledBy: string;
    /** The close button sits over art below md, as the log-in's does. */
    closeOverArt?: boolean;
    /** False for a popup left only by its own buttons, as the welcome is:
     *  no close button, and Escape and the backdrop do nothing. */
    dismissable?: boolean;
    /** False where the popup has no way out on a phone either, as the
     *  username choice: no grab bar, and no dragging it away. */
    grabbable?: boolean;
    /** The grab bar sits over art, where it has to be light to be seen. */
    grabOverArt?: boolean;
    /** Asked before any way out but the caller's own: false keeps it open,
     *  for a popup that asks first whether to lose what's in it. */
    canClose?: () => boolean;
    /** For a form: nearly the whole screen on a phone, and above the
     *  keyboard while it's up, so the foot of it stays in reach. */
    full?: boolean;
}

/**
 * Not a native `<dialog>`: showModal() brings ::backdrop, the top layer and UA
 * centring with it, all of which move pixels. Keyboard and focus are handled
 * here instead.
 *
 * A bottom sheet below `sm`, the centred dialog it always was from there up.
 * `dvh` not `vh`: `vh` measures against the viewport with the browser chrome
 * retracted, so a `90vh` panel is taller than what you can see.
 */
const BACKDROP =
    "fixed inset-0 z-50 flex h-dvh w-full items-end justify-center sm:items-center sm:px-4";

/* Its own layer, not the backdrop's background: dimmed as a sheet is pulled
   away, it fades without taking the sheet with it. */
const VEIL =
    "absolute inset-0 bg-overlay-backdrop backdrop-blur-sm motion-veil";

/* Full width below sm whatever width the caller asks for: a sheet is the
   screen's width, and a max-w meant for the dialog left it short of the
   edges on a wide phone. */
/* No outline of its own: it takes focus to hold it inside, and a popup that
   opens by itself (a level up, the welcome) would otherwise wear the
   browser's ring round the whole sheet. Its controls keep theirs. */
const PANEL =
    "relative outline-none max-h-[88dvh] motion-dialog overflow-y-auto max-sm:w-full max-sm:max-w-none " +
    "rounded-t-lg border border-b-0 border-subtle bg-surface-raised p-4 shadow-sheet " +
    // Clears the home indicator; plain p-4 anywhere without an inset.
    "pb-[calc(--spacing(4)+env(safe-area-inset-bottom))] " +
    "sm:max-h-[90dvh] sm:rounded-lg sm:border-b sm:p-6 sm:shadow-modal";

/* Of the backdrop rather than the screen, which is cut to what a keyboard
   leaves. The padding is its foot's, which a field would scroll in under. */
const FULL = "scroll-pb-24 max-sm:h-[95%] max-sm:max-h-[95%]";

const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

/* Outside the app root and outside this panel: a menu portalled from inside
   it, or the toasts. */
const isPortalled = (el: Element | null) =>
    !!el &&
    el !== document.body &&
    !document.getElementById("root")?.contains(el);

const Modal = ({
    onClose,
    children,
    className,
    showCloseButton = true,
    labelledBy,
    closeOverArt = false,
    dismissable = true,
    grabbable = true,
    grabOverArt = false,
    canClose,
    full = false,
}: ModalProps) => {
    const panelRef = useRef<HTMLDivElement>(null);
    const veilRef = useRef<HTMLDivElement>(null);
    const { leaving, leave } = useExit(panelRef);
    // Its own ways out play the exit; a caller closing it (after a save)
    // takes it away at once, as it always did.
    const close = () => {
        if (canClose && !canClose()) return false;
        leave(onClose);
    };
    const dismiss = dismissable ? close : () => {};

    /* On a phone it's a sheet: a grab bar at its top instead of the X, and
       pulled down, it goes, as a phone's own sheets do. */
    const wide = useMediaQuery(BREAKPOINT.sm);
    // Rendered or not, rather than hidden by a class: Tab can't land on
    // what isn't there.
    const grab = dismissable && grabbable && !wide;
    useSheetDrag(panelRef, veilRef, { enabled: grab, onDismiss: close });

    const keyboard = useKeyboardView(full && !wide);
    // The browser brought the field into view before the sheet shrank.
    useEffect(() => {
        if (!keyboard) return;
        const field = document.activeElement;
        if (panelRef.current?.contains(field)) {
            field?.scrollIntoView({ block: "nearest" });
        }
    }, [keyboard]);

    const onTop = useOverlay(dismiss);
    useInertApp();

    /* Tab and Shift+Tab go round the popup rather than out of it into the
       page behind, which a keyboard user can't see and shouldn't reach.
       Heard on the document, not the panel: focus that fell to the body,
       when the control holding it went, came back in from there. */
    useEffect(() => {
        const onKeyDown = (event: globalThis.KeyboardEvent) => {
            const panel = panelRef.current;
            if (event.key !== "Tab" || !panel || !onTop()) return;
            const focusable = [
                ...panel.querySelectorAll<HTMLElement>(FOCUSABLE),
            ].filter((el) => !el.closest("[hidden], [inert]"));
            const active = document.activeElement;
            if (focusable.length === 0) {
                event.preventDefault();
                panel.focus();
                return;
            }
            const first = focusable[0]!;
            const last = focusable[focusable.length - 1]!;
            // A portalled menu of its own (a dropdown) is its business.
            const outside = !panel.contains(active) && !isPortalled(active);
            if (
                event.shiftKey &&
                (outside || active === first || active === panel)
            ) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (outside || active === last)) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [onTop]);

    // move focus into the popup, and back out when it closes
    useEffect(() => {
        const previouslyFocused = document.activeElement as HTMLElement | null;
        panelRef.current?.focus();
        return () => previouslyFocused?.focus?.();
    }, []);

    return createPortal(
        <div
            className={BACKDROP}
            style={
                keyboard
                    ? { top: keyboard.top, height: keyboard.height }
                    : undefined
            }
            data-leaving={leaving || undefined}
            onMouseDown={dismiss}
        >
            <div
                ref={veilRef}
                aria-hidden
                data-leaving={leaving || undefined}
                className={VEIL}
            />
            <div
                ref={panelRef}
                data-leaving={leaving || undefined}
                role="dialog"
                aria-modal="true"
                aria-labelledby={labelledBy}
                tabIndex={-1}
                className={cn(PANEL, full && FULL, className)}
                onMouseDown={(event) => event.stopPropagation()}
            >
                {grab && (
                    // A button too: a tap closes it, and it's the way out a
                    // screen reader finds now the X is gone on a phone.
                    <button
                        type="button"
                        aria-label="Close"
                        {...{ [SHEET_HANDLE]: "" }}
                        onClick={close}
                        className="absolute inset-x-0 top-0 z-20 flex h-7 cursor-grab touch-none justify-center pt-2.5"
                    >
                        <span
                            aria-hidden
                            className={cn(
                                "h-1 w-10 rounded-full",
                                grabOverArt
                                    ? "shadow-sm bg-white/75"
                                    : "bg-content-muted/45"
                            )}
                        />
                    </button>
                )}
                {children}
                {showCloseButton && dismissable && !grab && (
                    <ClosePopupIcon onClick={close} overArt={closeOverArt} />
                )}
            </div>
        </div>,
        document.body
    );
};

export default Modal;
