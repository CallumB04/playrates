import type { ReactNode } from "react";
import { useCycle } from "../../hooks/useCycle";
import { cn } from "../../lib/cn";
import ArtBackdrop from "./ArtBackdrop";
import { cardClass } from "../ui/cardClass";

/** How long each game's art stays before the next fades in. */
const ART_MS = 7000;

/**
 * A card of one thing to do: its words on the left, its button on the
 * right, and the art of the games it's about fading slowly one into the
 * next behind them. Dark in both themes,
 * as art is at the top of a page. Without any, the plain card.
 */
const ArtBand = ({
    arts,
    children,
    action,
    labelledBy,
    compact = false,
}: {
    arts: (string | null | undefined)[];
    children: ReactNode;
    action: ReactNode;
    labelledBy?: string;
    /** One line, between a shelf's tabs and its games. */
    compact?: boolean;
}) => {
    const shown = arts.filter((url): url is string => !!url);
    const at = useCycle(shown.length, ART_MS);
    return (
        <section
            aria-labelledby={labelledBy}
            className={cardClass(
                cn(
                    "relative isolate overflow-hidden",
                    shown.length > 0 && "dark text-content"
                ),
                {
                    padding: "none",
                }
            )}
        >
            <ArtBackdrop url={shown[at]} fade="banner" slow />
            <div
                className={cn(
                    "relative flex flex-col sm:flex-row sm:items-center",
                    compact
                        ? "gap-3 p-3.5 sm:gap-6 sm:py-3 sm:pr-3 sm:pl-5"
                        : "gap-4 p-4 sm:gap-8 sm:p-5"
                )}
            >
                <div className="min-w-0 flex-1">{children}</div>
                <div className="shrink-0">{action}</div>
            </div>
        </section>
    );
};

export default ArtBand;
