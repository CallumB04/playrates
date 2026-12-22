import { useSyncExternalStore } from "react";

const anyOpen = () => !!document.querySelector('[aria-modal="true"]');

const watch = (changed: () => void) => {
    const observer = new MutationObserver(changed);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
};

/** Whether a popup is open on the page, kept up to date as they come and go. */
export const useDialogOpen = (): boolean =>
    useSyncExternalStore(watch, anyOpen, () => false);
