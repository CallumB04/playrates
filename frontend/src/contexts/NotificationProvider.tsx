import {
    useCallback,
    useEffect,
    useMemo,
    useReducer,
    type ReactNode,
} from "react";
import {
    notificationQueue,
    type NotificationSeverity,
    type NotificationType,
    type ToastAction,
} from "./notificationQueue";
import { NotificationContext, NotifyContext } from "./NotificationContext";
import { isOffline, OFFLINE_CHANGE_MESSAGE } from "../lib/offline";
import {
    errorToastText,
    onUnhandledSaveError,
    saveErrorMessage,
} from "../lib/saveErrors";

// A counter rather than Date.now(): two toasts raised in the same millisecond
// would share a React key, and the second would inherit the first's timers.
let nextId = 0;

export const NotificationProvider = ({ children }: { children: ReactNode }) => {
    const [toasts, dispatch] = useReducer(notificationQueue, []);

    const notify = useCallback(
        (
            text: ReactNode,
            type: NotificationType,
            severity?: NotificationSeverity,
            action?: ToastAction,
            options?: { join?: ReactNode }
        ) => {
            /* Offline, whatever failed failed for that one reason, so it
               says so, rather than each screen's own "Couldn't save". */
            const offline = type === "error" && isOffline();
            const said = type === "error" ? errorToastText(text) : text;
            dispatch({
                kind: "push",
                id: nextId++,
                text: offline ? OFFLINE_CHANGE_MESSAGE : said,
                type,
                severity,
                action: offline ? undefined : action,
                at: Date.now(),
                join: options?.join,
            });
        },
        []
    );

    useEffect(
        () =>
            onUnhandledSaveError((error) =>
                notify(saveErrorMessage(error), "error")
            ),
        [notify]
    );

    const dismiss = useCallback(
        (id: number) => dispatch({ kind: "dismiss", id }),
        []
    );

    const remove = useCallback(
        (id: number) => dispatch({ kind: "remove", id }),
        []
    );

    const value = useMemo(
        () => ({ toasts, notify, dismiss, remove }),
        [toasts, notify, dismiss, remove]
    );

    return (
        <NotifyContext.Provider value={notify}>
            <NotificationContext.Provider value={value}>
                {children}
            </NotificationContext.Provider>
        </NotifyContext.Provider>
    );
};
