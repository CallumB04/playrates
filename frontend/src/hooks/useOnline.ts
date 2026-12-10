import { useSyncExternalStore } from "react";
import { isOffline } from "../lib/offline";

const subscribe = (onChange: () => void) => {
    window.addEventListener("online", onChange);
    window.addEventListener("offline", onChange);
    return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
    };
};

/** False while the device has no connection, and back to true when it
 *  returns, so what changes are off for can turn back on by itself. */
export const useOnline = (): boolean =>
    useSyncExternalStore(
        subscribe,
        () => !isOffline(),
        () => true
    );
