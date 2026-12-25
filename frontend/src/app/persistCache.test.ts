import { afterEach, describe, expect, it, vi } from "vitest";
import {
    onlineManager,
    QueryClient,
    QueryObserver,
} from "@tanstack/react-query";
import {
    persistCache,
    restoreCache,
    saveCache,
    SAVED_MAX_AGE,
    type CacheStore,
    type SavedCache,
} from "./persistCache";

const memory = (initial?: SavedCache) => {
    let saved = initial;
    const store: CacheStore = {
        get: vi.fn(async () => saved),
        set: vi.fn(async (next) => {
            saved = next;
        }),
        clear: vi.fn(async () => {
            saved = undefined;
        }),
    };
    return { store, saved: () => saved };
};

const NOW = 1_800_000_000_000;
const whose = { userId: "u-1", buster: "build-1", now: NOW };

const seen = () => {
    const client = new QueryClient();
    client.setQueryData(["gamelogs", "me", "all"], { logs: 3 });
    client.setQueryData(["profiles", "me"], { username: "tester" });
    client.setQueryData(["games", "search", "zelda"], { hits: 1 });
    client.setQueryData(["admin", "overview", "week"], { members: 9 });
    return client;
};

afterEach(() => vi.useRealTimers());

describe("saving what was seen", () => {
    it("keeps the member's pages, not searches or the admin's", async () => {
        const { store, saved } = memory();
        await saveCache(seen(), store, whose);

        const keys = saved()!.state.queries.map((q) => q.queryKey);
        expect(keys).toEqual(
            expect.arrayContaining([
                ["gamelogs", "me", "all"],
                ["profiles", "me"],
            ])
        );
        expect(keys).toHaveLength(2);
        expect(saved()).toMatchObject({ userId: "u-1", buster: "build-1" });
    });

    it("never keeps a change that was waiting to be sent", async () => {
        const client = seen();
        onlineManager.setOnline(false);
        void client
            .getMutationCache()
            .build(client, { mutationFn: async () => {} })
            .execute(undefined);
        await vi.waitFor(() => expect(client.isMutating()).toBe(1));

        const { store, saved } = memory();
        await saveCache(client, store, whose);
        onlineManager.setOnline(true);
        expect(saved()!.state.mutations).toEqual([]);
    });

    it("clears it rather than saving, once nobody is signed in", async () => {
        const { store, saved } = memory();
        await saveCache(seen(), store, whose);
        await saveCache(seen(), store, { ...whose, userId: null });
        expect(saved()).toBeUndefined();
    });
});

describe("restoring it", () => {
    const savedBy = async (overrides: Partial<SavedCache> = {}) => {
        const { store, saved } = memory();
        await saveCache(seen(), store, whose);
        return memory({ ...saved()!, ...overrides });
    };

    it("puts the member's own back, from this build", async () => {
        const { store } = await savedBy();
        const client = new QueryClient();

        expect(await restoreCache(client, store, whose)).toBe(true);
        expect(client.getQueryData(["gamelogs", "me", "all"])).toEqual({
            logs: 3,
        });
    });

    it("never shows one member's data to another signed in on the device", async () => {
        const { store, saved } = await savedBy();
        const client = new QueryClient();

        expect(
            await restoreCache(client, store, { ...whose, userId: "u-2" })
        ).toBe(false);
        expect(client.getQueryData(["profiles", "me"])).toBeUndefined();
        expect(saved()).toBeUndefined();
    });

    it("throws away what another build saved, or what's over a week old", async () => {
        const other = await savedBy({ buster: "build-0" });
        expect(await restoreCache(new QueryClient(), other.store, whose)).toBe(
            false
        );

        const old = await savedBy({ savedAt: NOW - SAVED_MAX_AGE - 1 });
        expect(await restoreCache(new QueryClient(), old.store, whose)).toBe(
            false
        );
        expect(old.saved()).toBeUndefined();
    });

    it("restores nothing signed out", async () => {
        const { store } = await savedBy();
        expect(
            await restoreCache(new QueryClient(), store, {
                ...whose,
                userId: null,
            })
        ).toBe(false);
    });
});

describe("persistCache", () => {
    it("restores first, then saves a moment after anything changes", async () => {
        const first = await (async () => {
            const { store, saved } = memory();
            await saveCache(seen(), store, whose);
            return saved()!;
        })();
        const { store, saved } = memory({ ...first, savedAt: Date.now() });
        const client = new QueryClient();

        const stop = persistCache(client, {
            store,
            whose: () => ({ userId: "u-1", buster: "build-1" }),
            delay: 5,
        });
        await vi.waitFor(() =>
            expect(client.getQueryData(["profiles", "me"])).toEqual({
                username: "tester",
            })
        );

        client.setQueryData(["gamelogs", "me", "backlog"], { logs: 1 });
        await vi.waitFor(() =>
            expect(
                saved()!.state.queries.map((q) => q.queryKey)
            ).toContainEqual(["gamelogs", "me", "backlog"])
        );
        stop();
    });

    it("never saves an empty cache over what's kept before the restore", async () => {
        const store: CacheStore = {
            get: () => new Promise(() => {}),
            set: vi.fn(async () => {}),
            clear: vi.fn(async () => {}),
        };
        const client = new QueryClient();
        const stop = persistCache(client, {
            store,
            whose: () => ({ userId: "u-1", buster: "build-1" }),
            delay: 1,
        });
        client.setQueryData(["profiles", "me"], { username: "tester" });
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(store.set).not.toHaveBeenCalled();
        stop();
    });

    it("carries on online only when storage fails", async () => {
        const store: CacheStore = {
            get: vi.fn(async () => {
                throw new Error("no IndexedDB");
            }),
            set: vi.fn(async () => {
                throw new Error("no IndexedDB");
            }),
            clear: vi.fn(async () => {}),
        };
        const client = new QueryClient();
        const stop = persistCache(client, {
            store,
            whose: () => ({ userId: "u-1", buster: "build-1" }),
            delay: 1,
        });
        client.setQueryData(["profiles", "me"], { username: "tester" });
        await vi.waitFor(() => expect(store.set).toHaveBeenCalled());
        stop();
    });

    const started = async (whoseNow: () => { userId: string | null }) => {
        const { store, saved } = memory();
        const client = seen();
        const stop = persistCache(client, {
            store,
            whose: () => ({ ...whoseNow(), buster: "build-1" }),
            delay: 1,
        });
        client.setQueryData(["profiles", "me"], { username: "tester" });
        await vi.waitFor(() => expect(saved()).toBeDefined());
        return { client, store, saved, stop };
    };

    it("empties the copy when signing out clears the cache", async () => {
        let userId: string | null = "u-1";
        const { client, saved, stop } = await started(() => ({ userId }));

        userId = null;
        client.clear();
        await vi.waitFor(() => expect(saved()).toBeUndefined());
        stop();
    });

    it("leaves the copy alone when a page only looks at what's there", async () => {
        const { client, store, stop } = await started(() => ({
            userId: "u-1",
        }));
        vi.mocked(store.set).mockClear();

        const unwatch = new QueryObserver(client, {
            queryKey: ["profiles", "me"],
            queryFn: () => new Promise(() => {}),
        }).subscribe(() => {});
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(store.set).not.toHaveBeenCalled();
        unwatch();
        stop();
    });
});
