import type { QueryClient } from "@tanstack/react-query";
import { BUILD_ID } from "../lib/buildVersion";
import { readStoredSession } from "../lib/storedSession";
import { persistCache } from "./persistCache";

/** Keeps the signed-in member's data on the device, for offline. */
export const startOfflineCache = (client: QueryClient) =>
    persistCache(client, {
        whose: () => ({
            userId: readStoredSession()?.user.id ?? null,
            buster: BUILD_ID,
        }),
    });
