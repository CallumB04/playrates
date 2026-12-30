import { createContext } from "react";
import type { AppNotification } from "@playrates/shared";
import { usePatchNotification } from "../../hooks/queries/useNotificationActions";

/** When it came, for RowTitle to put under the title. */
export const RowTime = createContext<string | null>(null);

/* Under the mark and the title, with the width of the row to itself. */
export const BODY = "mt-1.5 text-body-sm text-content-secondary";

/** Read, and the menu shut behind it. */
export const useOpen = (
    notification: AppNotification,
    onNavigate: () => void
) => {
    const patch = usePatchNotification();
    return () => {
        if (notification.readAt === null) {
            patch.mutate({ id: notification.id, patch: { read: true } });
        }
        onNavigate();
    };
};
