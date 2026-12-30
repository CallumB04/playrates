import type { FollowUp, FollowUpAnswer, Game } from "@playrates/shared";
import { useSyncExternalStore } from "react";

export interface FollowUpOffer {
    kind: FollowUp;
    game: Pick<Game, "id" | "title">;
    /** Whose review it's about, for a friend's. */
    friend?: FollowUpAnswer["friend"];
}

let waiting: FollowUpOffer | null = null;
const listeners = new Set<() => void>();
const set = (offer: FollowUpOffer | null) => {
    waiting = offer;
    listeners.forEach((listener) => listener());
};

/** Holds an offer until the page has gone quiet. One at a time: a second
 *  takes the first's place. */
export const holdFollowUp = (offer: FollowUpOffer): void => set(offer);
export const clearFollowUp = (): void => set(null);

export const useWaitingFollowUp = (): FollowUpOffer | null =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => waiting
    );
