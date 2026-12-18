import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

/**
 * Steps through `length` things one at a time, every `ms`, round and
 * round: art that moves on by itself. Stays on the first with one thing,
 * or for anyone who asked for less motion.
 */
export const useCycle = (length: number, ms: number) => {
    const still = usePrefersReducedMotion();
    const [at, setAt] = useState(0);
    useEffect(() => {
        if (still || length < 2) return;
        const timer = window.setInterval(
            () => setAt((i) => (i + 1) % length),
            ms
        );
        return () => window.clearInterval(timer);
    }, [still, length, ms]);
    return length === 0 ? 0 : at % length;
};
