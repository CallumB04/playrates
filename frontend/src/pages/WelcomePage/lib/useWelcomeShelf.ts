import type {
    Game,
    GameLogSummary,
    OnboardingList,
    ShelfEntry,
} from "@playrates/shared";
import {
    useLogMutations,
    useMyGameLogIds,
    useMyShelf,
} from "../../../hooks/queries/useGameLogs";
import { retryUntilSaved } from "../../../lib/retryUntilSaved";
import { useJourney, type PickedGame } from "./journeyContext";
import { noteSpun } from "./spunGame";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Saved a few at a time: twenty at once is a lot to ask of the database
 *  in a new member's first minute. */
const AT_ONCE = 4;

export const toPicked = (entry: ShelfEntry): PickedGame[] => {
    const log = entry.logs[0];
    if (!entry.game || !log) return [];
    return [
        {
            logId: log.id,
            game: entry.game,
            rating: entry.rollup.rating,
            hours: entry.rollup.hoursPlayed,
            fresh:
                entry.logs.length === 1 &&
                Date.now() - Date.parse(log.createdAt) < DAY_MS,
        },
    ];
};

/** What to do about a game already on some shelf: nothing if it's there, or
 *  further on than this one; moved if it was only waiting. */
export const alreadyThere = (
    logged: GameLogSummary | undefined,
    list: OnboardingList
): { move: number } | "there" | null => {
    if (!logged) return null;
    const waiting = logged.logs.find(
        (log) => log.status === "wishlist" || log.status === "backlog"
    );
    return waiting && waiting.status !== list && list !== "wishlist"
        ? { move: waiting.id }
        : "there";
};

/** Runs them a few at a time, and says which didn't go in. */
export const saveAll = async <T>(
    items: T[],
    save: (item: T) => Promise<unknown>
): Promise<{ item: T; error: unknown }[]> => {
    const refused: { item: T; error: unknown }[] = [];
    for (let i = 0; i < items.length; i += AT_ONCE) {
        const batch = items.slice(i, i + AT_ONCE);
        const results = await Promise.allSettled(batch.map(save));
        results.forEach((result, n) => {
            if (result.status === "rejected") {
                refused.push({ item: batch[n], error: result.reason });
            }
        });
    }
    return refused;
};

/** One of their shelves, as the welcome fills it. */
export const useWelcomeShelf = (list: OnboardingList) => {
    const { preview, pretend, setPretend } = useJourney();
    const shelf = useMyShelf(list, {
        // The ones they've played most lead what's asked about; without
        // hours, as when picked here, the newest do.
        sort: list === "played" ? "hoursPlayed" : "added",
        limit: 50,
    });
    const { data: ids } = useMyGameLogIds();
    // An admin's own library has no part in their walk through.
    const logged = preview ? undefined : ids;
    const { create, patch, remove } = useLogMutations({ quiet: true });

    const games = preview
        ? pretend[list]
        : (shelf.data?.data ?? []).flatMap(toPicked);

    return {
        games,
        /** Whether a game is on this shelf, or has no place on it, being
         *  further on already. */
        standing: (gameId: number): "on" | "past" | null => {
            const log = logged?.find((l) => l.gameId === gameId);
            if (!log) return null;
            if (log.logs.some((l) => l.status === list)) return "on";
            return alreadyThere(log, list) === "there" ? "past" : null;
        },
        loading: !preview && shelf.isPending,
        fetching: !preview && shelf.isFetching,

        add: async (chosen: Game[]) => {
            if (preview) {
                setPretend(list, (was) => [
                    ...was,
                    ...chosen.map((game) => ({
                        logId: game.id,
                        game,
                        rating: null,
                        hours: null,
                        fresh: true,
                    })),
                ]);
                return [];
            }
            return saveAll(chosen, async (game) => {
                const there = alreadyThere(
                    logged?.find((l) => l.gameId === game.id),
                    list
                );
                if (there === "there") return;
                if (there)
                    await patch.mutateAsync({
                        logId: there.move,
                        input: { status: list },
                    });
                else
                    await create.mutateAsync({ gameId: game.id, status: list });
            });
        },

        takeOff: async (gone: PickedGame[]) => {
            if (preview) {
                setPretend(list, (was) => was.filter((g) => !gone.includes(g)));
                return [];
            }
            return saveAll(gone, (g) => remove.mutateAsync(g.logId));
        },

        /** Moves on at once; the save is tried until it lands. */
        rate: (picked: PickedGame, rating: number) => {
            if (preview) {
                setPretend(list, (was) =>
                    was.map((g) =>
                        g.logId === picked.logId ? { ...g, rating } : g
                    )
                );
                return;
            }
            retryUntilSaved(`rate:${picked.logId}:${rating}`, () =>
                patch.mutateAsync({ logId: picked.logId, input: { rating } })
            );
        },

        play: async (logId: number) => {
            if (preview) {
                // It stays put, first, which is where the real one shows.
                setPretend(list, (was) => [
                    ...was.filter((g) => g.logId === logId),
                    ...was.filter((g) => g.logId !== logId),
                ]);
                return;
            }
            await patch.mutateAsync({ logId, input: { status: "playing" } });
            noteSpun(logId);
        },

        /** Back onto the shelf from being played. */
        putBack: async (logId: number) => {
            if (preview) return;
            await patch.mutateAsync({ logId, input: { status: list } });
        },
    };
};
