import { X } from "lucide-react";
import IconMark from "./IconMark";
import {
    type AppNotification,
    type BadgeEarnedNotification,
    type CommunityReplyNotification,
    type FriendAcceptedNotification,
} from "@playrates/shared";
import {
    useClearNotifications,
    useSetNotificationsRead,
} from "../../hooks/queries/useNotificationActions";
import { cn } from "../../lib/cn";
import { rendererFor } from "./registry";
import {
    AcceptedGroupContent,
    BadgeGroupContent,
    FacePair,
    MedalPair,
    ReplyGroupContent,
} from "./GroupContents";
import { useRowSwipe } from "./useRowSwipe";
import ClearedLine from "./ClearedLine";
import { RowTime } from "./contentParts";
import { summaryOf } from "./notificationSummary";

/**
 * The shell every notification shares: mark, timestamp, unread dot and the
 * one control there is, Clear. What the row says comes from the renderer
 * registered against its kind, or for several of a kind on one day, from
 * the group's own wording.
 *
 * Opening a row reads it, so there's no read button; clearing reads it too.
 * Clear is standing rather than revealed on hover, as a phone has no hover,
 * and a phone can swipe the row away as well. A friend request waiting on an
 * answer isn't one of these: see FriendRequestCard.
 */
const NotificationItem = ({
    notification,
    group,
    onNavigate,
    onReadChange,
    preview = false,
}: {
    /** The newest, where it heads a group. */
    notification: AppNotification;
    /** Every notification in the row, newest first, where there are several. */
    group?: AppNotification[];
    onNavigate: () => void;
    /** Told when the row is read or unread by hand, so closing the bell
     *  leaves one marked unread as it is. */
    onReadChange?: (ids: number[], read: boolean) => void;
    /** A row that isn't in anyone's inbox yet, for the announcement composer:
     *  laid out exactly as the bell has it, with nothing to act on. */
    preview?: boolean;
}) => {
    const clear = useClearNotifications();
    const setRead = useSetNotificationsRead();
    const items = group && group.length > 1 ? group : [notification];
    const renderer = rendererFor(notification.kind);

    const unread = items.some((n) => n.readAt === null);
    const clearRow = () =>
        clear.mutate({
            items,
            label: <ClearedLine what={summaryOf(items)} />,
        });
    const toggleRead = () => {
        setRead.mutate({ items, read: unread });
        onReadChange?.(
            items.map((n) => n.id),
            unread
        );
    };
    const swipe = useRowSwipe({
        onLeft: () => clearRow(),
        onRight: toggleRead,
        enabled: !preview,
    });
    const { Content, Leading } = renderer;

    const body =
        items.length > 1 && notification.kind === "friend_accepted" ? (
            <AcceptedGroupContent
                items={items as FriendAcceptedNotification[]}
                onNavigate={onNavigate}
            />
        ) : items.length > 1 && notification.kind === "community_reply" ? (
            <ReplyGroupContent
                items={items as CommunityReplyNotification[]}
                onNavigate={onNavigate}
            />
        ) : items.length > 1 && notification.kind === "badge_earned" ? (
            <BadgeGroupContent
                items={items as BadgeEarnedNotification[]}
                onNavigate={onNavigate}
            />
        ) : (
            <Content notification={notification} onNavigate={onNavigate} />
        );

    const leading =
        items.length > 1 &&
        (notification.kind === "friend_accepted" ||
            notification.kind === "community_reply") ? (
            <FacePair
                actors={(
                    items as (
                        FriendAcceptedNotification | CommunityReplyNotification
                    )[]
                ).map((n) => n.actor)}
            />
        ) : items.length > 1 && notification.kind === "badge_earned" ? (
            <MedalPair items={items as BadgeEarnedNotification[]} />
        ) : Leading ? (
            <Leading notification={notification} />
        ) : (
            <IconMark icon={renderer.icon} tone={renderer.tone} />
        );

    return (
        <li
            className="relative touch-pan-y overflow-hidden rounded-md"
            {...swipe.handlers}
        >
            {swipe.offset < -16 && (
                <span
                    aria-hidden
                    className="absolute inset-y-0 right-4 flex items-center text-label font-medium text-content-secondary"
                >
                    Clear
                </span>
            )}
            {swipe.offset > 16 && (
                <span
                    aria-hidden
                    className="absolute inset-y-0 left-4 flex items-center text-label font-medium text-content-secondary"
                >
                    {unread ? "Mark as read" : "Mark as unread"}
                </span>
            )}
            <div
                style={
                    swipe.offset
                        ? { transform: `translateX(${swipe.offset}px)` }
                        : undefined
                }
                className={cn(
                    "relative rounded-md p-3 transition-colors [--mark:2.25rem] has-[[data-cover]]:[--mark:3rem]",
                    // Three signs at once, so it reads as new at a glance:
                    // a wash, a dot and heavier names. The colour is the
                    // mark's to say, so these are the same on every row.
                    unread
                        ? "bg-brand-subtle/60 notification-unread"
                        : "notification-read hover:bg-surface-hover"
                )}
            >
                {/* On the mark, so it takes no room of its own, and the mark
                    is the toggle: a press reads the row, and another unreads
                    it. A faint ring says so on a read one, under a mouse. */}
                <button
                    type="button"
                    title={unread ? "Mark as read" : "Mark as unread"}
                    aria-label={unread ? "Mark as read" : "Mark as unread"}
                    disabled={preview || setRead.isPending}
                    onClick={toggleRead}
                    className={cn(
                        "group/dot absolute top-3 left-3 z-10 h-(--mark) w-9 cursor-pointer rounded-sm",
                        "before:absolute before:-inset-1 before:content-['']",
                        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-default"
                    )}
                >
                    <span
                        className={cn(
                            "absolute -top-1 -left-1 size-3 rounded-full border-2 border-surface-raised transition-opacity",
                            unread
                                ? "bg-brand"
                                : "bg-content-muted opacity-0 group-hover/dot:opacity-100"
                        )}
                    />
                </button>
                {/* Marks are drawn at 40px, and sit here a little smaller. */}
                <div className="absolute top-3 left-3 h-(--mark) w-9">
                    <div className="flex size-10 origin-top-left scale-90">
                        {leading}
                    </div>
                </div>

                <RowTime value={notification.createdAt}>{body}</RowTime>

                <div className="absolute top-1.5 right-1.5">
                    <button
                        type="button"
                        title="Clear"
                        aria-label="Clear"
                        disabled={preview || clear.isPending}
                        onClick={clearRow}
                        className={cn(
                            "relative flex size-8 cursor-pointer items-center justify-center rounded-sm text-content-muted transition-colors",
                            "before:absolute before:-inset-2 before:content-[''] hover:bg-surface-hover hover:text-content",
                            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                            "disabled:cursor-not-allowed disabled:opacity-50"
                        )}
                    >
                        <X size={15} aria-hidden />
                    </button>
                    {unread && <span className="sr-only">Unread</span>}
                </div>
            </div>
        </li>
    );
};

export default NotificationItem;
