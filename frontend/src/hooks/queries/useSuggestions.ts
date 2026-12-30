import { useMemo } from "react";
import type { ShelfGame } from "@playrates/shared";
import { useMyShelf } from "./useGameLogs";
import { useSharedPlayers, useTasteMatches } from "./useFriends";

export const SUGGESTED = 6;

/** What counts as loving a game, out of ten. */
const LOVED = 8;

/** The ones they've played and rated 8 or more, best first: only ever their
 *  own word on it, so nobody without any is asked. */
export const useLovedGames = (): ShelfGame[] => {
    const { data: shelf } = useMyShelf("played", {
        sort: "rating",
        limit: SUGGESTED,
    });
    return useMemo(
        () =>
            (shelf?.data ?? []).flatMap((entry) =>
                entry.game && (entry.rollup.rating ?? 0) >= LOVED
                    ? [entry.game]
                    : []
            ),
        [shelf]
    );
};

/** The first of their backlog, most hyped at the top: what an empty Playing
 *  shelf could start. */
export const useBacklogToStart = (): ShelfGame[] => {
    const { data: shelf } = useMyShelf("backlog", {
        sort: "hype",
        limit: SUGGESTED,
    });
    return useMemo(
        () => (shelf?.data ?? []).flatMap((entry) => entry.game ?? []),
        [shelf]
    );
};

/** People to start with: who rates like them, else who plays the same.
 *  Nobody, when nothing they've logged points to anyone. */
export const useSuggestedPeople = () => {
    const matches = useTasteMatches();
    const shared = useSharedPlayers();
    const found = [matches.data, shared.data].find(
        (list) => (list?.length ?? 0) > 0
    );
    return matches.isPending || shared.isPending
        ? []
        : (found ?? []).slice(0, SUGGESTED).map(({ user }) => user);
};
