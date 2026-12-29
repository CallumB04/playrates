import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn";

/** As long as the transition below takes. */
export const REVEAL_MS = 240;

/** Something that opens to its own height under whatever asked for it, and
 *  closes the same way. What's in it is only there while it's open. */
const Reveal = ({
    id,
    open,
    seek = false,
    children,
}: {
    id?: string;
    open: boolean;
    /** Brought into sight once open, where it can open below the fold. */
    seek?: boolean;
    children: ReactNode;
}) => {
    const box = useRef<HTMLDivElement>(null);
    const [there, setThere] = useState(open);
    // Clipped only as it moves: a menu inside can hang past it.
    const [still, setStill] = useState(open);

    useEffect(() => {
        if (open) setThere(true);
        else setStill(false);
        const timer = setTimeout(() => {
            if (!open) return setThere(false);
            setStill(true);
            if (seek)
                box.current?.scrollIntoView?.({
                    block: "nearest",
                    behavior: "smooth",
                });
        }, REVEAL_MS);
        return () => clearTimeout(timer);
    }, [open, seek]);

    if (!open && !there) return null;
    return (
        <div
            ref={box}
            id={id}
            inert={!open}
            className={cn(
                "grid scroll-my-3 transition-[grid-template-rows,opacity] duration-240 ease-out-strong motion-reduce:transition-none starting:grid-rows-[0fr] starting:opacity-0",
                open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"
            )}
        >
            <div className={cn("min-h-0 min-w-0", !still && "overflow-hidden")}>
                {children}
            </div>
        </div>
    );
};

export default Reveal;
