import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
    wrappedPath,
    wrappedYearAt,
    type WrappedReadyNotification,
} from "@playrates/shared";
import { queryKeys } from "../../api";
import { useNotify } from "../../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import { usePatchNotification } from "../../hooks/queries/useNotificationActions";
import { useNotifications } from "../../hooks/queries/useNotifications";
import { useProgress } from "../../hooks/queries/useProgress";
import { useAtAPause } from "../../hooks/useAtAPause";
import { useNoDialogOpen } from "../../hooks/useNoDialogOpen";
import { useWelcomeOpen } from "../../lib/welcomeOpen";

/**
 * Says so in the corner when a game just logged gives a member their Wrapped,
 * beside the bell's own row. Only for one that arrives while they're here,
 * and only at a pause, so it never lands on someone still logging or over
 * the welcome.
 */
const Watch = ({ username, year }: { username: string; year: number }) => {
    const { data, dataUpdatedAt } = useNotifications(false);
    const { dataUpdatedAt: progressAt } = useProgress();
    const patch = usePatchNotification();
    const queryClient = useQueryClient();
    const notify = useNotify();
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const path = wrappedPath(username, year);

    // A list kept from an earlier visit can't tell what's new in this one.
    const live = dataUpdatedAt >= performance.timeOrigin;
    const row = live
        ? data?.data.find(
              (n): n is WrappedReadyNotification =>
                  n.kind === "wrapped_ready" && n.year === year
          )
        : undefined;

    const [waiting, setWaiting] = useState(false);
    const [settled, setSettled] = useState(false);
    useEffect(() => {
        if (!live || settled) return;
        if (!row) setWaiting(true);
        else if (!waiting || row.readAt !== null || pathname === path)
            setSettled(true);
    }, [live, row, waiting, settled, pathname, path]);

    /* Progress is read again after a run of saves, so the bell is too, while
       a Wrapped could still come: its own poll is up to a minute behind. */
    const lastProgress = useRef(0);
    useEffect(() => {
        const before = lastProgress.current;
        lastProgress.current = progressAt;
        if (before === 0 || before === progressAt || !waiting || row) return;
        void queryClient.invalidateQueries({
            queryKey: queryKeys.notifications.list(false),
        });
    }, [progressAt, waiting, row, queryClient]);

    // Home and the profile asked before there was one, and kept that answer.
    const arrived = waiting && row !== undefined;
    useEffect(() => {
        if (!arrived) return;
        void queryClient.invalidateQueries({
            queryKey: queryKeys.wrapped.byYear(username, year),
        });
    }, [arrived, queryClient, username, year]);

    const welcoming = useWelcomeOpen();
    const due = waiting && !settled && row !== undefined && !welcoming;
    const paused = useAtAPause(due);
    const clear = useNoDialogOpen(paused);
    useEffect(() => {
        if (!due || !clear || row.readAt !== null || pathname === path) return;
        setSettled(true);
        notify(`Your PlayRates Wrapped ${year} is ready`, "info", undefined, {
            label: "Open",
            dwell: OFFER_DWELL_MS,
            onClick: () => {
                patch.mutate({ id: row.id, patch: { read: true } });
                navigate(path);
            },
        });
    }, [due, clear, row, year, path, pathname, notify, navigate, patch]);

    return null;
};

const WrappedReadyToast = ({ username }: { username: string }) => {
    const year = wrappedYearAt(new Date());
    return year === null ? null : (
        <Watch key={year} username={username} year={year} />
    );
};

export default WrappedReadyToast;
