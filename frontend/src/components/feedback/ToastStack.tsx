import { createPortal } from "react-dom";
import { useNotificationState } from "../../contexts/NotificationContext";
import Toast from "./Toast";
import { useDialogOpen } from "../../hooks/useDialogOpen";
import { useWelcomeOpen } from "../../lib/welcomeOpen";

/**
 * Reads from context, so no component has to thread a callback through. The
 * list is always mounted: a live region that already exists when a toast is
 * inserted into it is announced far more reliably than one that appears with
 * the toast.
 *
 * Full width along the bottom of a phone, a column in the corner from `sm`.
 * Beside the app rather than in it, so a toast's buttons still answer while
 * a popup has made the app behind it inert.
 */
const ToastStack = () => {
    const { toasts, dismiss, remove } = useNotificationState();
    /* A phone's popup is a sheet from the bottom, its buttons where the
       toasts sit, so while one is open they go to the top instead. The
       welcome's button is there too. */
    const dialogOpen = useDialogOpen();
    const welcoming = useWelcomeOpen();
    const overSheet = dialogOpen || welcoming;

    return createPortal(
        <ol
            aria-label="Notifications"
            data-toast-stack
            data-placement={overSheet ? "top" : "bottom"}
            className={[
                // Over a popup's backdrop, where a failed save inside it is
                // said; under menus and the full-screen moments.
                "pointer-events-none fixed inset-x-4 z-[55] flex flex-col",
                // Above the tab bar and the home indicator, until lg.
                "bottom-[calc(--spacing(4)+var(--spacing-tabbar)+env(safe-area-inset-bottom))]",
                "sm:inset-x-auto sm:right-8 sm:bottom-[calc(--spacing(8)+var(--spacing-tabbar)+env(safe-area-inset-bottom))] sm:w-[27rem]",
                "lg:bottom-8",
                overSheet &&
                    "max-sm:top-[calc(--spacing(4)+env(safe-area-inset-top))] max-sm:bottom-auto",
            ]
                .filter(Boolean)
                .join(" ")}
        >
            {toasts.map((toast) => (
                <Toast
                    key={toast.id}
                    toast={toast}
                    onDismiss={dismiss}
                    onRemove={remove}
                />
            ))}
        </ol>,
        document.body
    );
};

export default ToastStack;
