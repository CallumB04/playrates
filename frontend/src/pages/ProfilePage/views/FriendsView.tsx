import type { FriendEdge } from "@playrates/shared";
import ProfilePicture from "../../../components/ProfilePicture";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import { formatCount, formatCountOf } from "../../../lib/format";
import { Link } from "react-router-dom";
import { buttonClass } from "../../../components/ui/buttonClass";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import { InviteButton } from "../../../components/progress/Invite";
import ListEmpty from "../components/ListEmpty";
import { useSuggestedPeople } from "../../../hooks/queries/useSuggestions";
import FriendRow from "../../../components/friends/FriendRow";
import Section from "../components/Section";
import FriendRequests from "../components/FriendRequests";

/** People whose games say they'd get on, for someone with no friends here
 *  yet: a short row, quieter than friends themselves. */
const PeopleToMeet = () => {
    const people = useSuggestedPeople();
    if (people.length === 0) return null;
    return (
        <div>
            <p className="text-body-sm text-content-secondary">
                People you might get on with
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-x-5">
                {people.map((person) => (
                    <li key={person.id} className="min-w-0">
                        <Link
                            to={`/user/${person.username}`}
                            className="flex min-h-11 items-center gap-2 rounded-sm text-body-sm font-medium text-content hover:text-brand-text focus-visible:outline-2 focus-visible:outline-brand"
                        >
                            <ProfilePicture
                                variant="friendRow"
                                username={person.username}
                                file={person.avatarUrl ?? ""}
                                accent={person.accent}
                                link={false}
                            />
                            <span className="truncate">{person.username}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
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
        <div className="flex flex-col gap-11">
            {isOwner && !isLoading && <FriendRequests edges={edges} />}

            {isLoading ? (
                <TextSkeleton lines={6} />
            ) : friends.length === 0 ? (
                isOwner ? (
                    // The people you'd want here may not be on PlayRates
                    // yet: asking them comes first.
                    <div className="flex flex-col gap-7">
                        <EmptyPlate
                            title="No friends yet"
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
                    </div>
                ) : (
                    <ListEmpty title="No friends yet" />
                )
            ) : (
                <Section
                    title={formatCountOf(friends.length, "friend")}
                    trailing={
                        isOwner ? (
                            <span className="mr-3">
                                <InviteButton />
                            </span>
                        ) : (
                            !!sharedCount && (
                                <span className="mr-3 text-body-sm text-content-secondary">
                                    {formatCount(sharedCount)} you both know
                                </span>
                            )
                        )
                    }
                >
                    <ul className="-mx-2.5 grid sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-3">
                        {onlineFirst.map(({ user: friend }) => (
                            <li key={friend.id}>
                                <FriendRow friend={friend} />
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
        </div>
    );
};

export default FriendsView;
