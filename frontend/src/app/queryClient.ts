import {
    MutationCache,
    onlineManager,
    QueryClient,
} from "@tanstack/react-query";
import { ApiError, queryKeys } from "../api";
import { isOffline } from "../lib/offline";
import { recordSaveFailure, settleSaveFailure } from "../lib/saveErrors";

declare module "@tanstack/react-query" {
    interface Register {
        mutationMeta: {
            /** The caller says nothing went wrong, on purpose: the default
             *  error toast stays away. */
            quiet?: boolean;
            /** Sent by the app itself (seen, onboarded): quiet, and it
             *  earns nothing, so progress isn't refreshed after it. */
            bookkeeping?: boolean;
        };
    }
}

/* The query library takes itself to be online until it hears otherwise, so
   a page opened offline asked the network, failed, and showed an error over
   what was saved. Told at the start, it waits instead, showing the saved
   copy, and asks once the connection is back. */
onlineManager.setOnline(!isOffline());

/* Anything you do might earn XP, finish a quest or unlock a badge, so any
   change refreshes your progress, once things go quiet: a refresh per click
   of a rating ate the write limit the clicks themselves needed. */
export const PROGRESS_REFRESH_MS = 1500;
let pending: ReturnType<typeof setTimeout> | undefined;
const refreshProgress = () => {
    clearTimeout(pending);
    pending = setTimeout(() => {
        void queryClient.invalidateQueries({
            queryKey: queryKeys.progress.all,
        });
    }, PROGRESS_REFRESH_MS);
};

const mutationCache: MutationCache = new MutationCache({
    onSuccess: (_data, _vars, _context, mutation) => {
        if (
            mutation.options.mutationKey?.[0] !== "progress" &&
            !mutation.meta?.bookkeeping
        ) {
            refreshProgress();
        }
    },
    /* Every failed save is said out loud. The caller hears of it after this
       runs, once the mutation has settled; if it raised no error of its own
       by then, the default toast does. */
    onError: (error, _vars, _context, mutation) => {
        if (mutation.meta?.quiet || mutation.meta?.bookkeeping) return;
        const failedAt = Date.now();
        recordSaveFailure(error, failedAt);
        const unsubscribe = mutationCache.subscribe((event) => {
            if (
                event.mutation === mutation &&
                event.type === "updated" &&
                event.action.type === "error"
            ) {
                unsubscribe();
                setTimeout(() => settleSaveFailure(error, failedAt), 0);
            }
        });
    },
});

/** No retries on 4xx — a 404 won't become a 200, so retrying just delays the
 *  error the UI wants to show. */
export const queryClient = new QueryClient({
    mutationCache,
    defaultOptions: {
        queries: {
            staleTime: 60_000,
            /* A week, as long as the device keeps what was seen for offline:
               a query dropped from here is dropped from what's kept too. */
            gcTime: 7 * 24 * 60 * 60_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
                if (
                    error instanceof ApiError &&
                    error.status !== undefined &&
                    error.status < 500
                ) {
                    return false;
                }
                return failureCount < 2;
            },
        },
        /* Always tried, so a change made offline is refused by the API
           client there and then. Left to its default, the library holds it
           and sends it, unannounced, once the connection is back. */
        mutations: { retry: 0, networkMode: "always" },
    },
});
