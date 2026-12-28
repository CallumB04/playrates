import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import BrandPattern from "../../../components/ui/BrandPattern";
import Wordmark from "../../../components/ui/Wordmark";
import { cn } from "../../../lib/cn";
import Arrival from "./Arrival";

/** How much shorter the screen gets before it's a keyboard and not the
 *  address bar coming back. */
const KEYBOARD_PX = 140;

/** The part of the screen a phone's keyboard leaves. Browsers slide it over
 *  the page without telling the layout, so the button at the foot would sit
 *  underneath it. Null with no keyboard up. */
const useAboveKeyboard = (): number | null => {
    const [height, setHeight] = useState<number | null>(null);
    useEffect(() => {
        const view = window.visualViewport;
        if (!view) return;
        const measure = () => {
            const covered = window.innerHeight - view.height;
            const up = covered > KEYBOARD_PX && view.scale === 1;
            setHeight(up ? Math.round(view.height) : null);
            // Safari scrolls the page up to the field; it all fits now.
            if (up) window.scrollTo(0, 0);
        };
        view.addEventListener("resize", measure);
        return () => view.removeEventListener("resize", measure);
    }, []);
    return height;
};

const quiet =
    "min-h-11 cursor-pointer rounded-sm text-body-sm leading-none text-content-secondary hover:text-content focus-visible:outline-2 focus-visible:outline-brand";

/**
 * What every step stands in: one screen tall, a bar along the top that
 * fills as they go, and nothing else to press. It stays put from step to
 * step, so the bar grows rather than starting again.
 */
const Frame = ({
    at,
    onBack,
    onSkip,
    leave,
    look = "plain",
    arriving = false,
    children,
}: {
    /** How far along, 0 to 1. */
    at: number;
    onBack?: () => void;
    onSkip?: () => void;
    leave: { label: string; onClick: () => void };
    /** dark: a picture fills the screen. banner: on a phone, one is across
     *  the top behind the bar. */
    look?: "plain" | "dark" | "banner";
    arriving?: boolean;
    children: ReactNode;
}) => {
    const above = useAboveKeyboard();
    const logo = useRef<HTMLDivElement>(null);
    const banner = look === "banner";
    return (
        <div
            data-keyboard={above !== null || undefined}
            style={above ? { height: above } : undefined}
            className={cn(
                "group/frame wlc relative isolate flex h-dvh flex-col overflow-hidden bg-surface text-content",
                look === "dark" && "dark",
                arriving && "wlc-arriving"
            )}
        >
            {look !== "dark" && (
                <BrandPattern
                    lit="none"
                    cell={150}
                    className="-z-20 opacity-25 brand-ground-faint dark:opacity-45"
                />
            )}
            {/* The same 16px either side of the line, whatever is beside it. */}
            <header
                className={cn(
                    "relative z-10 mt-[env(safe-area-inset-top)] flex h-15 shrink-0 items-center px-4 lg:h-20 lg:justify-center lg:px-10",
                    banner && "max-lg:dark"
                )}
            >
                <div
                    ref={logo}
                    className="wlc-name absolute left-10 hidden lg:block"
                >
                    <Wordmark drawn className="h-7" />
                </div>
                <div className="flex w-full items-center gap-4 lg:w-[440px]">
                    {onBack && (
                        <button
                            type="button"
                            aria-label="Back"
                            onClick={onBack}
                            className={cn(
                                "-m-3 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:text-content focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand",
                                banner
                                    ? "text-white lg:text-content-secondary"
                                    : "text-content-secondary"
                            )}
                        >
                            <ArrowLeft size={20} aria-hidden />
                        </button>
                    )}
                    <div
                        role="progressbar"
                        aria-label="Setting up"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(at * 100)}
                        className={cn(
                            "h-1.5 flex-1 overflow-hidden rounded-full",
                            banner
                                ? "bg-white/30 lg:bg-content-muted/25"
                                : "bg-content-muted/25"
                        )}
                    >
                        <div
                            className={cn(
                                "h-full rounded-full transition-[width] duration-500 ease-out-strong",
                                banner ? "bg-white lg:bg-brand" : "bg-brand"
                            )}
                            style={{ width: `${at * 100}%` }}
                        />
                    </div>
                    {onSkip && (
                        <button
                            type="button"
                            onClick={onSkip}
                            className={cn(
                                "-my-3 shrink-0",
                                quiet,
                                banner &&
                                    "text-white hover:text-white lg:text-content-secondary lg:hover:text-content"
                            )}
                        >
                            Skip
                        </button>
                    )}
                    {/* On a phone it's on the first screen, where Back
                        always leads. */}
                    {!onBack && (
                        <button
                            type="button"
                            onClick={leave.onClick}
                            className={cn("-my-3 shrink-0 lg:hidden", quiet)}
                        >
                            {leave.label}
                        </button>
                    )}
                </div>
                <button
                    type="button"
                    onClick={leave.onClick}
                    className={cn("absolute right-10 hidden lg:block", quiet)}
                >
                    {leave.label}
                </button>
            </header>
            <div className="flex min-h-0 flex-1 flex-col">{children}</div>
            {arriving && <Arrival home={logo} />}
        </div>
    );
};

export default Frame;
