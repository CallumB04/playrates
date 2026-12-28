import { useContext, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../../lib/cn";
import Button from "../ui/Button";
import { ImportFrameContext } from "./importFrame";

interface Action {
    label: string;
    onClick?: () => void;
    disabled?: boolean;
    /** The form it submits, when that's elsewhere on the page. */
    form?: string;
}

/**
 * An import's way back and way on. In a popup they follow what they're for.
 * Filling a screen they go to its foot, the same place at every stage, and
 * on a phone the screen's own Back stands in for the first.
 */
const ImportActions = ({
    back,
    go,
    above,
    inFooter = false,
}: {
    back: Action;
    go: Action;
    /** How it's getting on, or what went wrong. */
    above?: ReactNode;
    /** The popup's own footer has them, already set apart. */
    inFooter?: boolean;
}) => {
    const frame = useContext(ImportFrameContext);
    const stepBack = back.disabled ? undefined : back.onClick;
    const held = frame?.back;
    useEffect(() => {
        if (!held || !stepBack) return;
        held.current = stepBack;
        return () => {
            if (held.current === stepBack) held.current = null;
        };
    }, [held, stepBack]);

    const size = frame ? "lg" : "md";
    const buttons = (
        <>
            <Button
                type="button"
                size={size}
                variant="secondary"
                onClick={back.onClick}
                disabled={back.disabled}
                className={frame ? "max-lg:hidden" : "w-full sm:w-auto"}
            >
                {back.label}
            </Button>
            <Button
                type={go.form ? "submit" : "button"}
                form={go.form}
                size={size}
                onClick={go.onClick}
                disabled={go.disabled}
                className={
                    frame
                        ? "min-h-13 w-full lg:min-h-12 lg:w-auto"
                        : "w-full sm:w-auto"
                }
            >
                {go.label}
            </Button>
        </>
    );
    if (frame) {
        return (
            frame.foot &&
            createPortal(
                <div className="flex flex-col gap-3">
                    {above}
                    <div className="flex items-center lg:justify-end lg:gap-2">
                        {buttons}
                    </div>
                </div>,
                frame.foot
            )
        );
    }
    return (
        <>
            {above}
            <div
                className={cn(
                    "flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end",
                    !inFooter && "border-t border-subtle pt-4"
                )}
            >
                {buttons}
            </div>
        </>
    );
};

export default ImportActions;
