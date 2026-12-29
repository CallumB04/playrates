import { Link } from "react-router-dom";
import {
    badgeDef,
    type AppNotification,
    type BadgeEarnedNotification,
    type CommunityReplyNotification,
    type FriendAcceptedNotification,
    type FriendUser,
    type Metal,
} from "@playrates/shared";
import BadgeMedal from "../progress/BadgeMedal";
import ProfilePicture from "../ProfilePicture";
import { useAuth } from "../../contexts/AuthContext";
import { cn } from "../../lib/cn";
import { formatCount } from "../../lib/format";
import { profilePath } from "../../lib/profilePaths";
import { usePatchNotification } from "../../hooks/queries/useNotificationActions";
import { threadPath } from "../community/paths";
import { namesOf } from "./notificationSections";
import { replyPhrase, replyTarget } from "./notificationSummary";
import { RowLink } from "./NotificationContents";

const TITLE = "text-body-sm font-medium text-content";
const BODY = "mt-0.5 text-body-sm text-content-secondary";

/** Several people at once: the latest two faces, overlapping. Each scales
 *  down towards its own corner, or both shrink into the middle as one. */
export const FacePair = ({ actors }: { actors: FriendUser[] }) => (
    <span className="relative flex size-10 shrink-0">
        {actors.slice(0, 2).map((actor, i) => (
            <span
                key={actor.id}
                className={
                    i === 0
                        ? "absolute top-0 left-0 z-10 origin-top-left scale-75 rounded-full ring-2 ring-surface-raised"
                        : "absolute right-0 bottom-0 origin-bottom-right scale-75 rounded-full"
                }
            >
                <ProfilePicture
                    variant="friendRow"
                    username={actor.username}
                    file={actor.avatarUrl ?? ""}
                    accent={actor.accent}
                    link={false}
                />
            </span>
        ))}
    </span>
);

/** The day's best two medals, overlapping the same way. */
export const MedalPair = ({ items }: { items: BadgeEarnedNotification[] }) => (
    <span className="relative flex size-10 shrink-0">
        {[...items]
            .sort((a, b) => b.metal - a.metal)
            .flatMap((n) => {
                const badge = badgeDef(n.badge);
                return badge ? [{ badge, metal: n.metal as Metal }] : [];
            })
            .slice(0, 2)
            .map(({ badge, metal }, i) => (
                <BadgeMedal
                    key={`${badge.key}:${metal}`}
                    badge={badge}
                    metal={metal}
                    size="xs"
                    className={
                        i === 0
                            ? "absolute! top-0 left-0 z-10 size-7"
                            : "absolute! right-0 bottom-0 size-7"
                    }
                />
            ))}
    </span>
);

/** Opening a group reads every row in it. */
const useOpenAll = (items: AppNotification[], onNavigate: () => void) => {
    const patch = usePatchNotification();
    return () => {
        for (const n of items) {
            if (n.readAt === null) {
                patch.mutate({ id: n.id, patch: { read: true } });
            }
        }
        onNavigate();
    };
};

export const AcceptedGroupContent = ({
    items,
    onNavigate,
}: {
    items: FriendAcceptedNotification[];
    onNavigate: () => void;
}) => {
    const open = useOpenAll(items, onNavigate);
    return (
        <Link to="/me/friends" onClick={open} className="group block">
            <p className={TITLE}>
                <span className="group-hover:underline">
                    {namesOf(items.map((n) => n.actor.username))}
                </span>{" "}
                <span className="font-normal text-content-secondary">
                    accepted your friend requests
                </span>
            </p>
        </Link>
    );
};

export const ReplyGroupContent = ({
    items,
    onNavigate,
}: {
    items: CommunityReplyNotification[];
    onNavigate: () => void;
}) => {
    const open = useOpenAll(items, onNavigate);
    const latest = items[0]!;
    // Each name once, however many times they replied.
    const names = [...new Set(items.map((n) => n.actor.username))];
    return (
        <RowLink
            hidden={latest.hidden}
            to={`${threadPath(latest.threadId)}#message-${latest.messageId}`}
            onClick={open}
        >
            <p className={TITLE}>
                <span className="group-hover:underline">{namesOf(names)}</span>{" "}
                <span className="font-normal text-content-secondary">
                    {replyPhrase(latest.reason)}
                </span>
                {replyTarget(latest)}
            </p>
            {latest.excerpt && (
                <p className={`${BODY} line-clamp-2`}>“{latest.excerpt}”</p>
            )}
        </RowLink>
    );
};

export const BadgeGroupContent = ({
    items,
    onNavigate,
}: {
    items: BadgeEarnedNotification[];
    onNavigate: () => void;
}) => {
    const open = useOpenAll(items, onNavigate);
    const { user } = useAuth();
    // A badge once, however many metals it went up in the day.
    const names = [
        ...new Set(items.flatMap((n) => badgeDef(n.badge)?.name ?? [])),
    ];
    return (
        <Link
            to={user ? profilePath(user.username, "badges") : "/"}
            onClick={open}
            className="group block"
        >
            <p className={cn(TITLE, "group-hover:underline")}>
                {formatCount(items.length)} new badges
            </p>
            <p className={BODY}>{namesOf(names)}</p>
        </Link>
    );
};
