import { useSyncExternalStore } from "react";

let page: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

/** Opens the feedback box from anywhere: the footer, Settings, the bell. It
 *  keeps the page it was opened on, which the API takes 200 characters of. */
export const openFeedback = (): void => {
    page = window.location.pathname.slice(0, 200);
    emit();
};

export const closeFeedback = (): void => {
    page = null;
    emit();
};

/** The page it's open on, or null while it's shut. */
export const useFeedbackBox = (): string | null =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        () => page,
        () => null
    );
