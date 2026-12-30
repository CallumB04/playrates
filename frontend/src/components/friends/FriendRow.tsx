import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { FriendUser } from "@playrates/shared";
import ProfilePicture from "../ProfilePicture";
import PresenceDot from "../ui/PresenceDot";
import { cn } from "../../lib/cn";

/** A friend, or someone who may become one, in their own words. Only being
 *  online is worth saying: beside the name, so every row is the same
 *  height. */
const FriendRow = ({
    friend,
    actions,
    stacked = false,
    dense = false,
}: {
    friend: FriendUser;
    /** Buttons at the row's end, outside its link. */
    actions?: ReactNode;
    /** Under the name on a phone, for more than one: beside it they left
     *  it no room. */
    stacked?: boolean;
    /** One short line each, for a list that can run to fifty. */
    dense?: boolean;
}) => {
    const link = (
        <Link
            to={`/user/${friend.username}`}
            className={cn(
                "flex h-full min-w-0 flex-1 items-center rounded-md lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                dense ? "gap-3 px-2.5 py-1.5" : "gap-3.5 p-2.5"
            )}
        >
            <span className="relative shrink-0">
                <ProfilePicture
                    variant={dense ? "friendRow" : "review"}
                    username={friend.username}
                    file={friend.avatarUrl ?? ""}
                    accent={friend.accent}
                    link={false}
                />
                {friend.online && <PresenceDot online />}
            </span>
            <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2.5">
                    <span className="truncate font-display text-name text-content">
                        {friend.username}
                    </span>
                    {friend.online && (
                        <span className="shrink-0 text-label-sm font-medium text-success">
                            Online
                        </span>
                    )}
                </span>
                {friend.bio && (
                    <span
                        className={cn(
                            "line-clamp-1 text-body-sm text-content-secondary",
                            dense && "max-sm:hidden"
                        )}
                    >
                        {friend.bio}
                    </span>
                )}
            </span>
        </Link>
    );
    if (!actions) return link;
    return (
        <div
            className={cn(
                "flex h-full items-center gap-1",
                stacked && "max-sm:flex-col max-sm:items-stretch max-sm:pb-2"
            )}
        >
            {link}
            <span
                className={cn(
                    "flex shrink-0 items-center gap-1 pr-1",
                    stacked && "max-sm:grid max-sm:grid-cols-2 max-sm:px-2.5"
                )}
            >
                {actions}
            </span>
        </div>
    );
};

export default FriendRow;
