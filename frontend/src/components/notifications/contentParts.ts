import type { AppNotification } from "@playrates/shared";
import { usePatchNotification } from "../../hooks/queries/useNotificationActions";

export const TITLE = "text-body-sm font-medium text-content";
export const BODY = "mt-0.5 text-body-sm text-content-secondary";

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
