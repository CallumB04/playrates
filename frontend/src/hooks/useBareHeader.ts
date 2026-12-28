import { useEffect, useState, type RefObject } from "react";

/** How far down the page the bar comes back, before words run under the
 *  links. */
const TOP = 8;

/**
 * Whether the header can go without its bar over Home's art: at the top of
 * the page, with none of its menus open, which stand on the bar's colours.
 */
export const useBareHeader = (
    header: RefObject<HTMLElement | null>,
    enabled: boolean
): boolean => {
    const [clear, setClear] = useState(true);
    useEffect(() => {
        const el = header.current;
        if (!enabled || !el) return;
        const read = () =>
            setClear(
                window.scrollY <= TOP &&
                    !el.querySelector('[aria-expanded="true"]')
            );
        read();
        const menus = new MutationObserver(read);
        menus.observe(el, {
            subtree: true,
            childList: true,
            attributeFilter: ["aria-expanded"],
        });
        window.addEventListener("scroll", read, { passive: true });
        return () => {
            menus.disconnect();
            window.removeEventListener("scroll", read);
        };
    }, [header, enabled]);
    return enabled && clear;
};
