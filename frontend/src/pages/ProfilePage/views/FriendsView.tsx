import type { FriendEdge } from "@playrates/shared";
import Panel, { PanelCount } from "../../../components/ui/Panel";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { formatCount } from "../../../lib/format";
import { Link } from "react-router-dom";
import { buttonClass } from "../../../components/ui/buttonClass";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import { InviteButton } from "../../../components/progress/Invite";
import ListEmpty from "../components/ListEmpty";
import { useSuggestedPeople } from "../../../hooks/queries/useSuggestions";
import FriendRow from "../components/FriendRow";
import FriendRequests from "../components/FriendRequests";

/** People to look at, for someone with no friends here yet. */
const PeopleToMeet = () => {
    const people = useSuggestedPeople();
    if (people.length === 0) return null;
    return (
        <section className="px-2 pt-5 pb-2">
            <h3 className="mb-1.5 font-display text-heading text-content">
                People you might get on with
            </h3>
            <ul className="-mx-2 grid sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-3">
                {people.map((person) => (
                    <li key={person.id}>
                        <FriendRow friend={person} />
                    </li>
                ))}
            </ul>
        </section>
    );
};

interface FriendsViewProps {
    /** Every edge: friends, and on your own profile your requests too. */
    edges: FriendEdge[];
    isLoading: boolean;
    isOwner: boolean;
    /** How many of them you also know. Omitted on your own profile. */
    sharedCount?: number;
}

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
                        <>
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
                            <PeopleToMeet />
                        </>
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
