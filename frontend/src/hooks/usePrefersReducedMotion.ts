import { useMediaQuery } from "./useMediaQuery";

/** theme.css covers the CSS animations. This is for motion driven from JS:
 *  the figure roll, the indeterminate sweep and the game picker's reel. */
export const usePrefersReducedMotion = (): boolean =>
    useMediaQuery("(prefers-reduced-motion: reduce)");
