import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { ReferralJoinedNotification } from "@playrates/shared";
import { useAuth } from "../../contexts/AuthContext";
import { useNotify } from "../../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import { useNotifications } from "../../hooks/queries/useNotifications";
import { useNoDialogOpen } from "../../hooks/useNoDialogOpen";
import { profilePath } from "../../lib/profilePaths";
import { namesOf } from "./notificationSections";

const KEY = "pr_invites_said";

/** The newest one said on this device. They're numbered in order. */
const lastSaid = (): number => {
    try {
        return Number(localStorage.getItem(KEY)) || 0;
    } catch {
        return 0;
    }
};

/**
 * Someone they invited has joined: said once in the corner when they're next
 * here, and in the bell after that. Only what's come since the bell was last
 * opened, as anything older has been seen.
 */
const InviteToast = () => {
    const { user } = useAuth();
    const { data } = useNotifications(false);
    const notify = useNotify();
    const navigate = useNavigate();
    const seenAt = data?.seenAt ?? "";
    const joined = (data?.data ?? []).filter(
        (n): n is ReferralJoinedNotification =>
            n.kind === "referral_joined" &&
            n.readAt === null &&
            n.createdAt > seenAt &&
            n.id > lastSaid()
    );
    const clear = useNoDialogOpen(joined.length > 0);
    const newest = joined[0]?.id;

    useEffect(() => {
        if (!clear || !user || newest === undefined) return;
        try {
            localStorage.setItem(KEY, String(newest));
        } catch {
            // Private browsing: it's said again next visit, until it's read.
        }
        const [first] = joined;
        notify(
            `${namesOf(joined.map((n) => n.username))} joined from your invite`,
            "success",
            undefined,
            {
                label: joined.length > 1 ? "See friends" : "See their profile",
                dwell: OFFER_DWELL_MS,
                onClick: () =>
                    navigate(
                        joined.length > 1
                            ? "/me/friends"
                            : profilePath(first!.username)
                    ),
            }
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps -- said once for each newest, with whatever the rest are then
    }, [clear, newest, user]);

    return null;
};

export default InviteToast;
