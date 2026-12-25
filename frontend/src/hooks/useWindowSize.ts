import { useEffect, useState } from "react";

/** The window's width, once per frame at most. Not its height: a phone's
 *  changes as the address bar hides, and redrew whole grids mid-scroll. */
export const useWindowSize = (): { width: number } => {
    const [width, setWidth] = useState(() => window.innerWidth);

    useEffect(() => {
        let frame = 0;

        const handleResize = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => setWidth(window.innerWidth));
        };

        window.addEventListener("resize", handleResize);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("resize", handleResize);
        };
    }, []);

    return { width };
};
