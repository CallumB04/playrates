import { BRAND_NAME } from "../../constants/brand";
import { cn } from "../../lib/cn";

interface WordmarkProps {
    /** Sets the height; the width follows. */
    className?: string;
    /** Over art or a dark picture, whatever the theme. */
    onMedia?: boolean;
    /** The P as strokes, so `logo-draw-once` here or around it can draw it.
     *  It looks the same standing still. */
    drawn?: boolean;
}

/** The name with the logo as its P, all in the text colour around it but for
 *  the dot: a purple P beside white letters read as "layRates" when small.
 *  The name is there in words for readers and copying. */
const Wordmark = ({
    className,
    onMedia = false,
    drawn = false,
}: WordmarkProps) => (
    <>
        <svg
            viewBox="0 -9 1523 318"
            aria-hidden
            className={cn(
                "w-auto shrink-0 logo-in-name",
                onMedia && "logo-on-media",
                className
            )}
        >
            {/* Drawn in the page itself (vite.config.ts): its curves are a
                lot of script. */}
            {drawn ? (
                <use href="#logo-draw" x="-24" y="-24" />
            ) : (
                <use href="#logo-mark" />
            )}
            <use href="#logo-letters" fill="currentColor" />
        </svg>
        <span className="sr-only">{BRAND_NAME}</span>
    </>
);

export default Wordmark;
