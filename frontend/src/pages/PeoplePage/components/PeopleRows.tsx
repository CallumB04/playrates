import { useState } from "react";
import { Link } from "react-router-dom";
import type {
    ActiveMember,
    FriendUser,
    NewMember,
    PersonLikeYou,
    SharedGame,
} from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import ProfilePicture from "../../../components/ProfilePicture";
import PresenceDot from "../../../components/ui/PresenceDot";
import ShowMoreToggle from "../../../components/ui/ShowMoreToggle";
import { BREAKPOINT, useMediaQuery } from "../../../hooks/useMediaQuery";
import { formatCountOf } from "../../../lib/format";

const LINK =
    "lift rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand";

const COVERS = 3;

const ROWS = "grid gap-x-12 gap-y-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-7";

const Row = ({
    user,
    line,
    games,
}: {
    user: FriendUser;
    line: string;
    games: SharedGame[];
}) => (
    <Link
        to={`/user/${user.username}`}
        className={`group flex items-center gap-3 ${LINK}`}
    >
        <span className="relative shrink-0">
            <ProfilePicture
                variant="friendRowLarge"
                username={user.username}
                file={user.avatarUrl ?? ""}
                accent={user.accent}
                link={false}
            />
            {user.online && <PresenceDot online />}
        </span>
        <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-name text-content group-hover:text-brand-text">
                {user.username}
            </span>
            <span className="block truncate text-body-sm text-content-secondary">
                {line}
            </span>
        </span>
        <span className="flex shrink-0 gap-1.5">
            {games
                .filter((game) => game.coverUrl)
                .slice(0, COVERS)
                .map((game) => (
                    <GameCover
                        key={game.id}
                        coverUrl={game.coverUrl}
                        title={game.title}
                        sizes="40px"
                        className="aspect-3/4 w-10 rounded-xs shadow-cover"
                    />
                ))}
        </span>
    </Link>
);

/** Everyone after the first, a line each: a few, then the rest if asked. */
export const PeopleRows = ({
    title,
    people,
}: {
    title: string;
    people: PersonLikeYou[];
}) => {
    const [open, setOpen] = useState(false);
    const few = useMediaQuery(BREAKPOINT.sm) ? 6 : 4;
    if (people.length === 0) return null;
    return (
        <section className="flex flex-col gap-5">
            <h2 className="font-display text-section text-content">{title}</h2>
            <ul className={ROWS}>
                {(open ? people : people.slice(0, few)).map((person) => (
                    <li key={person.user.id} className="min-w-0">
                        <Row
                            user={person.user}
                            line={
                                person.agreement === null
                                    ? formatCountOf(
                                          person.shared,
                                          "shared game"
                                      )
                                    : `${person.agreement}% match`
                            }
                            games={person.games}
                        />
                    </li>
                ))}
            </ul>
            {people.length > few && (
                <ShowMoreToggle
                    open={open}
                    onToggle={() => setOpen((was) => !was)}
                    className="self-start"
                />
            )}
        </section>
    );
};

/** The busiest members this month, for anybody who hasn't a match yet. */
export const MostActive = ({ members }: { members: ActiveMember[] }) =>
    members.length > 0 && (
        <section className="flex flex-col gap-5">
            <h2 className="font-display text-section text-content">
                Most active on PlayRates
            </h2>
            <ul className={ROWS}>
                {members.map(({ user, level, games }) => (
                    <li key={user.id} className="min-w-0">
                        <Row
                            user={user}
                            line={`Level ${level}`}
                            games={games}
                        />
                    </li>
                ))}
            </ul>
        </section>
    );

export const NewThisWeek = ({ members }: { members: NewMember[] }) =>
    members.length > 0 && (
        <section className="flex flex-col gap-5">
            <h2 className="font-display text-section text-content">
                New this week
            </h2>
            <ul className="grid grid-cols-3 gap-x-4 gap-y-6 sm:flex sm:flex-wrap sm:gap-x-8">
                {members.map(({ user }) => (
                    <li key={user.id} className="min-w-0 sm:w-24">
                        <Link
                            to={`/user/${user.username}`}
                            className={`group flex flex-col items-center gap-2 ${LINK}`}
                        >
                            <ProfilePicture
                                variant="review"
                                username={user.username}
                                file={user.avatarUrl ?? ""}
                                accent={user.accent}
                                link={false}
                            />
                            <span className="max-w-full truncate font-display text-name text-content group-hover:text-brand-text">
                                {user.username}
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
