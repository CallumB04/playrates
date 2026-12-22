/** Which card on home carries its one primary button. */
export type HomeLead = "top" | "wrapped" | "event";

/**
 * One primary action on home's first screen, so there's always one thing
 * it asks of you and never two competing. With nothing being played, the
 * top card's (pick a game, or find one); while something is, Wrapped
 * while it's offered, then the event. Until what's being played is
 * known, the top card holds it, so no button turns primary and back.
 */
export const homeLead = ({
    playingKnown,
    playingCount,
    wrapped,
}: {
    playingKnown: boolean;
    playingCount: number;
    /** A Wrapped on offer, with a story to tell. */
    wrapped: boolean;
}): HomeLead => {
    if (!playingKnown || playingCount === 0) return "top";
    return wrapped ? "wrapped" : "event";
};
