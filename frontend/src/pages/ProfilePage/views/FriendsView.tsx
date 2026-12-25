import type { FriendEdge, FriendUser } from "@playrates/shared";
import Panel, { PanelCount } from "../../../components/ui/Panel";
import ProfilePicture from "../../../components/ProfilePicture";
import PresenceDot from "../../../components/ui/PresenceDot";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { formatCount } from "../../../lib/format";
import { Link } from "react-router-dom";
import { buttonClass } from "../../../components/ui/buttonClass";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import { InviteButton } from "../../../components/progress/Invite";
import ListEmpty from "../components/ListEmpty";
import FriendRequests from "../components/FriendRequests";

interface FriendsViewProps {
    /** Every edge: friends, and on your own profile your requests too. */
    edges: FriendEdge[];
    isLoading: boolean;
    isOwner: boolean;
    /** How many of them you also know. Omitted on your own profile. */
    sharedCount?: number;
}

/** A friend, in their own words. Only being online is worth saying: beside
 *  the name, so every row is the same height. */
const FriendRow = ({ friend }: { friend: FriendUser }) => (
    <Link
        to={`/user/${friend.username}`}
        className="flex h-full items-center gap-3.5 rounded-md p-2.5 lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
    >
        <span className="relative shrink-0">
            <ProfilePicture
                variant="review"
                username={friend.username}
                file={friend.avatarUrl ?? ""}
                accent={friend.accent}
                link={false}
            />
            {friend.online && <PresenceDot online />}
        </span>
        <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2.5">
                <span className="truncate font-display text-[17px] font-semibold text-content">
                    {friend.username}
                </span>
                {friend.online && (
                    <span className="shrink-0 text-label-sm font-medium text-success">
                        Online
                    </span>
                )}
            </span>
            {friend.bio && (
                <span className="line-clamp-1 text-body-sm text-content-secondary">
                    {friend.bio}
                </span>
            )}
        </span>
    </Link>
);

/** The whole friend list, and on your own profile the requests waiting. */
const FriendsView = ({
    edges,
    isLoading,
    isOwner,
    sharedCount,
}: FriendsViewProps) => {
    const friends = edges.filter((e) => e.status === "friend");
    const onlineFirst = [...friends].sort(
        (a, b) => Number(b.user.online) - Number(a.user.online)
    );

    return (
        <div className="flex flex-col gap-6">
            {isOwner && !isLoading && <FriendRequests edges={edges} />}

            <Panel
                title="Friends"
                trailing={
                    !isLoading && (
                        <span className="flex items-center gap-4">
                            {isOwner && friends.length > 0 && <InviteButton />}
                            <PanelCount value={formatCount(friends.length)} />
                        </span>
                    )
                }
                bodyClassName="p-2"
            >
                {isLoading ? (
                    <div className="px-2 py-3">
                        <TextSkeleton lines={6} />
                    </div>
                ) : friends.length === 0 ? (
                    isOwner ? (
                        // The people you'd want here may not be on PlayRates
                        // yet: asking them comes first.
                        <EmptyPlate
                            title="No friends yet"
                            body="Invite people you know, or find some who rate like you."
                            action={
                                <div className="flex flex-col gap-2 sm:flex-row">
                                    <InviteButton
                                        variant="button"
                                        className="w-full sm:w-auto"
                                    />
                                    <Link
                                        to="/people"
                                        className={buttonClass(
                                            "secondary",
                                            "w-full sm:w-auto"
                                        )}
                                    >
                                        Find people
                                    </Link>
                                </div>
                            }
                        />
                    ) : (
                        <ListEmpty title="No friends yet" />
                    )
                ) : (
                    <>
                        {sharedCount !== undefined && sharedCount > 0 && (
                            <p className="px-2 pb-1 text-label-sm text-content-muted">
                                {formatCount(sharedCount)} you both know
                            </p>
                        )}
                        <ul className="grid sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-3">
                            {onlineFirst.map(({ user: friend }) => (
                                <li key={friend.id}>
                                    <FriendRow friend={friend} />
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </Panel>
        </div>
    );
};

export default FriendsView;
