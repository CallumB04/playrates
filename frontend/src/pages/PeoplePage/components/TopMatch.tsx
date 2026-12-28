import { Link } from "react-router-dom";
import { Check, UserPlus } from "lucide-react";
import type { PersonLikeYou } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import ProfilePicture from "../../../components/ProfilePicture";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import { useNotify } from "../../../contexts/NotificationContext";
import { useFriendRelation } from "../../../hooks/queries/useFriends";

const AddFriend = ({
    person: { user },
    onAdd,
}: {
    person: PersonLikeYou;
    onAdd: () => void;
}) => {
    const notify = useNotify();
    const { relation, send, isPending } = useFriendRelation(user.id);
    const size = "w-full sm:w-52";
    if (relation === "friend" || relation === "request-received")
        return (
            <Link
                to={`/user/${user.username}`}
                className={buttonClass("primary", size, "lg")}
            >
                See their profile
            </Link>
        );
    const sent = relation === "request-sent" || send.isSuccess;
    return (
        <Button
            size="lg"
            variant={sent ? "secondary" : "primary"}
            disabled={sent || isPending}
            className={size}
            onClick={() => {
                onAdd();
                send.mutate(undefined, {
                    onError: () =>
                        notify("Couldn’t send that request", "error"),
                });
            }}
        >
            {sent ? (
                <Check size={18} aria-hidden />
            ) : (
                <UserPlus size={18} aria-hidden />
            )}
            {sent ? "Request sent" : "Add friend"}
        </Button>
    );
};

/** The one who rates most like you, and the games you share. */
const TopMatch = ({
    person,
    onAdd,
}: {
    person: PersonLikeYou;
    onAdd: () => void;
}) => {
    const { user, agreement, games } = person;
    return (
        <section
            aria-labelledby="top-match"
            className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-10"
        >
            <div className="flex min-w-0 flex-1 flex-col gap-4 lg:flex-row lg:items-end lg:gap-8">
                <div className="flex min-w-0 items-center gap-4 lg:contents">
                    <Link
                        to={`/user/${user.username}`}
                        tabIndex={-1}
                        aria-hidden
                        className="shrink-0 rounded-full shadow-[0_18px_44px_rgb(0_0_0/0.45)] lift"
                    >
                        <ProfilePicture
                            variant="match"
                            username={user.username}
                            file={user.avatarUrl ?? ""}
                            accent={user.accent}
                            link={false}
                        />
                    </Link>
                    <div className="min-w-0 flex-1">
                        <h2
                            id="top-match"
                            className="line-clamp-2 pb-[0.12em] font-display text-section leading-tight font-semibold [overflow-wrap:anywhere] lg:text-title lg:leading-[1.1]"
                        >
                            <Link
                                to={`/user/${user.username}`}
                                className="hover:underline hover:decoration-2 hover:underline-offset-4"
                            >
                                {user.username}
                            </Link>
                        </h2>
                        <p className="font-display text-heading text-content lg:mt-1">
                            {agreement}% match
                        </p>
                        <div className="mt-4 max-lg:hidden">
                            <AddFriend person={person} onAdd={onAdd} />
                        </div>
                    </div>
                </div>
            </div>
            <ul
                aria-label="Games you share"
                className="grid grid-cols-4 gap-2.5 lg:flex lg:shrink-0 lg:gap-3"
            >
                {games.map((game) => (
                    <li key={game.id} className="lg:w-26">
                        <Link
                            to={`/game/${game.id}`}
                            aria-label={game.title}
                            title={game.title}
                            className="block rounded-sm lift hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                            <GameCover
                                coverUrl={game.coverUrl}
                                title=""
                                sizes="104px"
                                className="aspect-3/4 rounded-sm shadow-cover"
                            />
                        </Link>
                    </li>
                ))}
            </ul>
            <div className="lg:hidden">
                <AddFriend person={person} onAdd={onAdd} />
            </div>
        </section>
    );
};

export default TopMatch;
