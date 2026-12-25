import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { orderScope } from "../lib/orderSaves";

/** Long enough to tap "up" again, short enough that leaving feels saved. */
export const ORDER_SETTLE_MS = 600;

interface OrderSave<T, R> {
    /** Puts the order on screen, and answers with how to take it back. */
    show: (order: T) => Promise<() => void>;
    save: (order: T) => Promise<R>;
    /** The answer to the last move. Older ones are never handed over. */
    onSaved: (result: R) => unknown;
    /** After the last move failed and was taken back. */
    onFailed: () => unknown;
}

/**
 * Shows each new order at once and saves only the last, after a pause. A
 * save per step could land out of order and keep an older one, and each
 * answer put back whatever had moved since. An order still waiting is saved
 * as the list goes, or as the page is hidden or closed.
 *
 * The promise is for the save: a move overtaken by another resolves, and
 * the last one speaks for them all if it fails.
 */
export const useSettledOrder = <T, R>(
    scopeId: string,
    order: OrderSave<T, R>,
    delay = ORDER_SETTLE_MS
) => {
    const client = useQueryClient();
    const latest = useRef(order);
    useEffect(() => {
        latest.current = order;
    });
    // To before the first move not yet saved, not the one before the last.
    const undo = useRef<(() => void) | null>(null);

    useEffect(() => {
        const scope = orderScope(client, scopeId);
        const flush = () => {
            if (scope.waiting?.owner === latest) scope.waiting.send();
        };
        const onHide = () => {
            if (document.visibilityState === "hidden") flush();
        };
        document.addEventListener("visibilitychange", onHide);
        window.addEventListener("pagehide", flush);
        return () => {
            document.removeEventListener("visibilitychange", onHide);
            window.removeEventListener("pagehide", flush);
            flush();
        };
    }, [client, scopeId]);

    return useCallback(
        (next: T) =>
            new Promise<void>((resolve, reject) => {
                const scope = orderScope(client, scopeId);
                if (scope.waiting?.owner === latest) scope.waiting.drop();
                else scope.waiting?.send();

                const move = ++scope.moves;
                const isLast = () => scope.moves === move;
                const shown = latest.current.show(next).then((back) => {
                    undo.current ??= back;
                });

                const save = async () => {
                    try {
                        const result = await latest.current.save(next);
                        if (isLast()) {
                            undo.current = null;
                            void latest.current.onSaved(result);
                        }
                        resolve();
                    } catch (error) {
                        // The move after it carries the whole order.
                        if (!isLast()) return resolve();
                        await shown;
                        undo.current?.();
                        undo.current = null;
                        void latest.current.onFailed();
                        reject(error);
                    }
                };
                const send = () => {
                    clearTimeout(timer);
                    scope.waiting = null;
                    scope.saving = save();
                };
                const timer = setTimeout(send, delay);
                scope.waiting = {
                    owner: latest,
                    send,
                    drop: () => {
                        clearTimeout(timer);
                        resolve();
                    },
                };
            }),
        [client, scopeId, delay]
    );
};

/** The same, in the shape of the mutation it stands in for. */
export const asMutation = <T>(move: (order: T) => Promise<void>) => ({
    mutateAsync: move,
    mutate: (order: T, options?: { onError?: () => void }) => {
        move(order).catch(() => options?.onError?.());
    },
});
