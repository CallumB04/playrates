import { ChevronRight } from "lucide-react";
import type { FriendRequestNotification } from "@playrates/shared";
import { useFriendRelation } from "../../hooks/queries/useFriends";
import { formatCount, relativeTime } from "../../lib/format";
import ProfilePicture from "../ProfilePicture";
import Button from "../ui/Button";
import { ActorLink } from "./NotificationContents";

const CARD = "notification-unread rounded-md bg-brand-subtle/60 p-3.5";

/** Someone asking to be friends, and the bell's only real buttons: it stays
 *  until it's answered, so it can't be read or cleared. */
export const FriendRequestCard = ({
    notification: { actor, createdAt },
    onNavigate,
}: {
    notification: FriendRequestNotification;
    onNavigate: () => void;
}) => {
    const { accept, remove, isPending } = useFriendRelation(actor.id);
    return (
        <li className={CARD}>
            <div className="flex items-center gap-3">
                <ProfilePicture
                    variant="friendRowLarge"
                    username={actor.username}
                    file={actor.avatarUrl ?? ""}
                    accent={actor.accent}
                    link={false}
                />
                <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-name text-content">
                        <ActorLink actor={actor} onNavigate={onNavigate} />
                    </p>
                    <p className="text-body-sm text-content-secondary">
                        Wants to be friends
                    </p>
                </div>
                <time
                    dateTime={createdAt}
                    className="shrink-0 self-start pt-1 text-label-sm text-content-muted"
                >
                    {relativeTime(createdAt)}
                </time>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                    onClick={() => accept.mutate()}
                    disabled={isPending}
                    aria-label={`Accept ${actor.username}’s request`}
                >
                    Accept
                </Button>
                <Button
                    variant="secondary"
                    onClick={() => remove.mutate()}
                    disabled={isPending}
                    aria-label={`Decline ${actor.username}’s request`}
                >
                    Decline
                </Button>
            </div>
        </li>
    );
};

/** Several at once, however many: one card with who and how many, and the
 *  rest in a list of their own. */
export const FriendRequestsCard = ({
    items,
    count,
    onOpen,
}: {
    items: FriendRequestNotification[];
    /** Every one waiting, where the bell holds only the latest. */
    count: number;
    onOpen: () => void;
}) => {
    const total = Math.max(count, items.length);
    const [first, second] = items.map((n) => n.actor.username);
    // One name past two, or the count is what a phone cuts off.
    const names =
        total === 2 && second
            ? `${first} and ${second}`
            : `${first} and ${formatCount(total - 1)} others`;
    return (
        <li>
            <button
                type="button"
                aria-haspopup="dialog"
                onClick={onOpen}
                className={`${CARD} flex w-full cursor-pointer items-center gap-3 text-left transition-colors hover:bg-brand-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand`}
            >
                <span className="flex shrink-0">
                    {items.slice(0, 3).map(({ actor }, i, shown) => (
                        <span
                            key={actor.id}
                            className={
                                i === shown.length - 1
                                    ? "block"
                                    : // Cut away where the next one overlaps.
                                      "-mr-4 block [mask-image:radial-gradient(circle_22px_at_44px_50%,transparent_21.5px,#000_22px)]"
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
                <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-content">
                        {formatCount(total)} friend requests
                    </span>
                    <span className="line-clamp-1 text-body-sm text-content-secondary">
                        {names}
                    </span>
                </span>
                <ChevronRight
                    size={18}
                    aria-hidden
                    className="shrink-0 text-content-muted"
                />
            </button>
        </li>
    );
};
