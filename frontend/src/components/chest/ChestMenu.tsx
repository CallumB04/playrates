import { lazy, Suspense, useEffect, useId, useRef, useState } from "react";
import { popoverClass } from "../ui/popover";
import Modal from "../ui/Modal";
import { useDailyChest } from "../../hooks/queries/useChest";
import { cn } from "../../lib/cn";
import { BREAKPOINT, useMediaQuery } from "../../hooks/useMediaQuery";
import { useDismiss } from "../../hooks/useDismiss";
import { whenIdle } from "../../lib/whenIdle";
import ChestGlyph from "./ChestGlyph";
import { useMenuTheme } from "../../hooks/useMenuTheme";

// The drawn chest and its opening only matter once it's pressed.
const loadPanel = () => import("./ChestPanel");
const ChestPanel = lazy(loadPanel);

const PanelLoading = () => <div aria-busy className="min-h-32" />;

/**
 * The day's chest, in the header beside the bell: a dot while today's is
 * waiting, quiet once it's opened. Behind it, as the bell does, a bottom
 * sheet below `sm` and a popover from there up.
 */
const ChestMenu = () => {
    const { data: chest } = useDailyChest();
    const [open, setOpen] = useState(false);
    const menuTheme = useMenuTheme();
    const wrapRef = useRef<HTMLDivElement>(null);
    const isPhone = !useMediaQuery(BREAKPOINT.sm);
    const titleId = useId();
    const waiting = !!chest && !chest.opened;

    useEffect(
        () => (waiting ? whenIdle(() => void loadPanel()) : undefined),
        [waiting]
    );

    // The sheet on a phone closes itself, through Modal.
    useDismiss([wrapRef], () => setOpen(false), {
        enabled: open && !isPhone,
        escape: true,
    });

    if (!chest) return null;

    const close = () => setOpen(false);
    const panel = (
        <Suspense fallback={<PanelLoading />}>
            <ChestPanel chest={chest} titleId={titleId} />
        </Suspense>
    );

    return (
        <div ref={wrapRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-haspopup="dialog"
                aria-label={
                    waiting
                        ? "Daily chest, ready to open"
                        : "Daily chest, opened today. Next one tomorrow"
                }
                className={cn(
                    "relative flex size-9 items-center justify-center rounded-sm lift before:absolute before:-inset-1 before:content-[''] hover:text-brand-text sm:size-11 sm:before:hidden",
                    open
                        ? "text-brand-text"
                        : waiting
                          ? "text-content"
                          : "text-content-muted"
                )}
            >
                <ChestGlyph open={!waiting} />
                {waiting && (
                    <span
                        aria-hidden
                        data-testid="chest-dot"
                        className="absolute top-1 right-1 size-2.5 rounded-full border border-surface earned-fill sm:top-2 sm:right-2"
                    />
                )}
            </button>

            {open &&
                (isPhone ? (
                    <Modal
                        onClose={close}
                        labelledBy={titleId}
                        className="w-full"
                    >
                        {panel}
                    </Modal>
                ) : (
                    <div
                        role="dialog"
                        aria-labelledby={titleId}
                        className={popoverClass(
                            cn(
                                "absolute top-[calc(100%+0.6rem)] right-0 z-40 w-[20rem] p-4 [--pop-origin:top_right]",
                                menuTheme
                            ),
                            "menu"
                        )}
                    >
                        {panel}
                    </div>
                ))}
        </div>
    );
};

export default ChestMenu;
