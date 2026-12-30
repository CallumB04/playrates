import { useEffect, useState } from "react";

/** How far down the page the bar comes back, before words run under the
 *  links. */
const TOP = 8;

/** Whether the header can go without its bar over a page's art: at the top
 *  of the page. */
export const useBareHeader = (enabled: boolean): boolean => {
    const [clear, setClear] = useState(true);
    useEffect(() => {
        if (!enabled) return;
        const read = () => setClear(window.scrollY <= TOP);
        read();
        window.addEventListener("scroll", read, { passive: true });
        return () => window.removeEventListener("scroll", read);
    }, [enabled]);
    return enabled && clear;
};
