import { useContext, type ReactNode } from "react";
import Button from "../../../components/ui/Button";
import type { ButtonVariant } from "../../../components/ui/buttonClass";
import { cn } from "../../../lib/cn";
import { DirectionContext, TITLE_ID } from "../lib/stepContext";

/**
 * One step: what's in it, and the way on, which on a phone is always at the
 * foot of the screen. A ground of its own goes outside what slides, so a
 * picture fills the screen while the words move over it.
 */
export const Step = ({
    ground,
    foot,
    children,
}: {
    ground?: ReactNode;
    foot?: ReactNode;
    children: ReactNode;
}) => {
    const back = useContext(DirectionContext);
    return (
        <>
            {ground}
            <div
                data-back={back || undefined}
                className="wlc-step flex min-h-0 flex-1 flex-col"
            >
                <div className="flex min-h-0 flex-1 flex-col">{children}</div>
                {foot && (
                    <footer className="shrink-0 px-4 pt-3 pb-[max(--spacing(5),env(safe-area-inset-bottom))] lg:hidden">
                        {foot}
                    </footer>
                )}
            </div>
        </>
    );
};

export const Title = ({
    children,
    lead,
    className,
}: {
    children: ReactNode;
    lead?: ReactNode;
    className?: string;
}) => (
    <div className={className}>
        <h1
            id={TITLE_ID}
            tabIndex={-1}
            className="font-display text-[1.75rem] leading-[1.1] font-semibold tracking-tight text-balance outline-none lg:text-title"
        >
            {children}
        </h1>
        {lead && (
            <div className="mt-2 text-body text-content-secondary lg:mt-4">
                {lead}
            </div>
        )}
    </div>
);

/** The step's one way on. */
export const Go = ({
    children,
    onClick,
    disabled,
    variant = "primary",
}: {
    children: ReactNode;
    onClick: () => void;
    disabled?: boolean;
    variant?: ButtonVariant;
}) => (
    <Button
        size="lg"
        variant={variant}
        onClick={onClick}
        disabled={disabled}
        className="min-h-13 w-full"
    >
        {children}
    </Button>
);

/** Words and the way on at the left; the pictures fill the rest. */
export const Split = ({
    side,
    action,
    children,
    scroll,
}: {
    side: ReactNode;
    action: ReactNode;
    children: ReactNode;
    /** The words' side is the long one, so on a phone it's what scrolls. */
    scroll?: boolean;
}) => (
    <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-12 lg:pl-10">
        <div
            className={cn(
                "flex flex-col px-4 lg:-mx-2 lg:min-h-0 lg:px-2 lg:pt-6 lg:pb-10",
                scroll
                    ? "min-h-0 flex-1 overflow-y-auto pb-2"
                    : "shrink-0 lg:overflow-y-auto"
            )}
        >
            {side}
            <div className="mt-auto hidden pt-6 lg:block">{action}</div>
        </div>
        <div
            className={cn("relative min-h-0 flex-1", scroll && "max-lg:hidden")}
        >
            {children}
        </div>
    </div>
);
