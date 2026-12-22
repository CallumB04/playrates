import { useCallback, useEffect, useRef } from "react";

/** Long enough to finish dragging a meter or tapping through a score. */
export const SETTLE_MS = 800;

/**
 * Saves a value once it stops changing, one save per key, with only the
 * last value. A save per step tripped the write limit and could land out
 * of order, keeping an in-between score. Whatever is still waiting when
 * the component goes (Continue, closing the sheet) is saved then.
 */
export const useSettledSave = <K, V>(
    save: (key: K, value: V) => void,
    delay = SETTLE_MS
) => {
    const latest = useRef(save);
    useEffect(() => {
        latest.current = save;
    });
    const waiting = useRef(
        new Map<K, { value: V; timer: ReturnType<typeof setTimeout> }>()
    );

    useEffect(() => {
        const map = waiting.current;
        return () => {
            for (const [key, { value, timer }] of map) {
                clearTimeout(timer);
                latest.current(key, value);
            }
            map.clear();
        };
    }, []);

    return useCallback(
        (key: K, value: V) => {
            const map = waiting.current;
            clearTimeout(map.get(key)?.timer);
            map.set(key, {
                value,
                timer: setTimeout(() => {
                    map.delete(key);
                    latest.current(key, value);
                }, delay),
            });
        },
        [delay]
    );
};
