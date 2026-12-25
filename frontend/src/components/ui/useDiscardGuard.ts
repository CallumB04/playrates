import { useEffect, useState } from "react";

/** Asks before a popup closes on unsaved work. `requestClose` goes on every
 *  way out that drops it (Cancel, the X), `canClose` on the popup for
 *  Escape, the backdrop and a swipe; saving calls `onClose` itself. */
export const useDiscardGuard = (dirty: boolean, onClose: () => void) => {
    const [asking, setAsking] = useState(false);
    return {
        asking,
        requestClose: () => (dirty ? setAsking(true) : onClose()),
        canClose: () => {
            if (dirty) setAsking(true);
            return !dirty;
        },
        keep: () => setAsking(false),
        discard: onClose,
    };
};

export type DiscardGuard = ReturnType<typeof useDiscardGuard>;

/** For a form inside a popup it doesn’t own: says when there’s unsaved work
 *  in it, and that there’s none once it’s gone. */
export const useTellDirty = (
    dirty: boolean,
    onDirty: ((dirty: boolean) => void) | undefined
) => {
    useEffect(() => {
        onDirty?.(dirty);
        return () => onDirty?.(false);
    }, [dirty, onDirty]);
};
