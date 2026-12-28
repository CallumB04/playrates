import {
    STATUS_PRESENTATION,
    type DisplayStatus,
} from "../../constants/gameStatus";
import { cn } from "../../lib/cn";

/** The dark disc a cover's corner wears, in both themes: box art is any
 *  colour, so the glyph brings its own ground. */
export const MARK_DISC =
    "dark grid size-6.5 place-items-center rounded-full bg-(--ink-900) text-content shadow-[0_2px_8px_rgb(0_0_0/0.45)] ring-1 ring-white/15 sm:size-8";

/** Hung over a cover's top right corner. */
export const MARK_CORNER = "absolute -top-1.5 -right-1.5 sm:-top-2 sm:-right-2";

export const StatusGlyph = ({
    status,
    className,
}: {
    status: DisplayStatus;
    className?: string;
}) => {
    const { mark: Glyph, onMediaTone } = STATUS_PRESENTATION[status];
    return (
        <Glyph
            aria-hidden
            className={cn("size-3.5 sm:size-4", onMediaTone, className)}
        />
    );
};

/** A game's status on its cover: one solid shape, its word in the tooltip
 *  and to a screen reader. */
const StatusMark = ({
    status,
    named = true,
    className,
}: {
    status: DisplayStatus;
    /** Off where the link around it already says the status. */
    named?: boolean;
    className?: string;
}) => {
    const { label } = STATUS_PRESENTATION[status];
    return (
        <span
            title={label}
            role={named ? "img" : undefined}
            aria-label={named ? label : undefined}
            aria-hidden={named ? undefined : true}
            className={cn(MARK_DISC, className)}
        >
            <StatusGlyph status={status} />
        </span>
    );
};

export default StatusMark;
