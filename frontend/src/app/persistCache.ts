import {
    dehydrate,
    hydrate,
    type DehydratedState,
    type Query,
    type QueryCacheNotifyEvent,
    type QueryClient,
} from "@tanstack/react-query";

/** How long what's saved is trusted. Past it, it is thrown away rather than
 *  shown as though it might still be so. */
export const SAVED_MAX_AGE = 7 * 24 * 60 * 60_000;

export interface SavedCache {
    /** The build that saved it: another build may read its data otherwise. */
    buster: string;
    /** Whose it is. Someone else signing in on the device never sees it. */
    userId: string;
    savedAt: number;
    state: DehydratedState;
}

export interface CacheStore {
    get(): Promise<SavedCache | undefined>;
    set(saved: SavedCache): Promise<void>;
    clear(): Promise<void>;
}

/* Answers that are about a moment or someone else's view of the site, not
   what the member has seen: searches, and the admin's pages. */
const isKept = (key: readonly unknown[]): boolean => {
    if (key[0] === "admin" || key[0] === "referrals") return false;
    if (key.includes("search")) return false;
    // The welcome keeps its own copy, with what hasn't been sent yet.
    if (key[0] === "onboarding") return false;
    return true;
};

export const shouldSave = (query: Query): boolean =>
    query.state.status === "success" && isKept(query.queryKey);

/* What's worth writing the copy again for. Not a component mounting or a
   fetch starting, which change nothing saved. Removals count: they're how
   signing out empties it. */
const changesCopy = (event: QueryCacheNotifyEvent): boolean =>
    event.type === "removed" ||
    (event.type === "updated" &&
        (event.action.type === "success" ||
            event.action.type === "invalidate"));

interface Whose {
    userId: string | null;
    buster: string;
    now: number;
}

/** Puts back what was saved, if it's this member's, from this build, and
 *  recent; anything else is thrown away. True when something came back. */
export const restoreCache = async (
    client: QueryClient,
    store: CacheStore,
    { userId, buster, now }: Whose
): Promise<boolean> => {
    const saved = await store.get();
    if (!saved) return false;
    if (
        !userId ||
        saved.userId !== userId ||
        saved.buster !== buster ||
        now - saved.savedAt > SAVED_MAX_AGE
    ) {
        await store.clear();
        return false;
    }
    // Only fills in what isn't fresher already: a page that loaded first wins.
    hydrate(client, saved.state);
    return true;
};

/** Saves what the member has seen; signed out, clears it instead. */
export const saveCache = async (
    client: QueryClient,
    store: CacheStore,
    { userId, buster, now }: Whose
): Promise<void> => {
    if (!userId) {
        await store.clear();
        return;
    }
    await store.set({
        buster,
        userId,
        savedAt: now,
        state: dehydrate(client, {
            shouldDehydrateQuery: shouldSave,
            // A change is made now or not at all, never kept to send later.
            shouldDehydrateMutation: () => false,
        }),
    });
};

const DB_NAME = "playrates";
const STORE_NAME = "offline";
const RECORD = "queries";

const openDb = (): Promise<IDBDatabase> =>
    new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () =>
            request.result.createObjectStore(STORE_NAME);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });

const run = async <T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> => {
    const db = await openDb();
    try {
        return await new Promise<T>((resolve, reject) => {
            const request = action(
                db.transaction(STORE_NAME, mode).objectStore(STORE_NAME)
            );
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close();
    }
};

/** The device's IndexedDB: room for far more than localStorage's few MB. */
export const indexedDbStore: CacheStore = {
    get: () =>
        run("readonly", (s) => s.get(RECORD) as IDBRequest<SavedCache>).then(
            (saved) => saved ?? undefined
        ),
    set: (saved) =>
        run("readwrite", (s) => s.put(saved, RECORD)).then(() => {}),
    clear: () => run("readwrite", (s) => s.delete(RECORD)).then(() => {}),
};

/**
 * Restores what was saved, then saves again a moment after anything
 * changes. Every failure is swallowed: without storage (private windows,
 * old browsers) the site works as it always did, online only.
 */
export const persistCache = (
    client: QueryClient,
    {
        store = indexedDbStore,
        whose,
        delay = 1000,
    }: {
        store?: CacheStore;
        whose: () => Omit<Whose, "now">;
        delay?: number;
    }
): (() => void) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let restored = false;
    const save = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            // Not before the restore: an empty first save would wipe it.
            if (!restored) return;
            void saveCache(client, store, {
                ...whose(),
                now: Date.now(),
            }).catch(() => {});
        }, delay);
    };
    const unsubscribe = client.getQueryCache().subscribe((event) => {
        if (changesCopy(event)) save();
    });
    void restoreCache(client, store, { ...whose(), now: Date.now() })
        .catch(() => false)
        .finally(() => {
            restored = true;
            save();
        });
    return () => {
        clearTimeout(timer);
        unsubscribe();
    };
};
