import { Link } from "react-router-dom";
import ProfilePicture from "../../components/ProfilePicture";
import PresenceDot from "../../components/ui/PresenceDot";
import { cn } from "../../lib/cn";
import { useId, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { FriendUser, Profile, SharedGame } from "@playrates/shared";
import { queryKeys, searchProfiles } from "../../api";
import GameCover from "../../components/game/GameCover";
import FriendProfile from "../../components/FriendProfile";
import Button from "../../components/ui/Button";
import { cardClass } from "../../components/ui/cardClass";
import { EmptyNote } from "../../components/ui/EmptyPlate";
import { Input } from "../../components/ui/Input";
import LoadFailed from "../../components/ui/LoadFailed";
import PageHeader from "../../components/ui/PageHeader";
import { TextSkeleton } from "../../components/ui/Skeleton";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useAuth } from "../../contexts/AuthContext";
import {
    useNewMembers,
    useSharedPlayers,
    useTasteMatches,
} from "../../hooks/queries/useFriends";
import { formatCountOf, relativeTime } from "../../lib/format";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePageMeta } from "../../hooks/usePageMeta";

const asFriendUser = (profile: Profile): FriendUser => ({
    id: profile.id,
    username: profile.username,
    avatarUrl: profile.avatarUrl,
    accent: profile.accent,
    bio: profile.bio,
    online: profile.online,
});

const Results = ({ term }: { term: string }) => {
    const { data, isPending, isError, refetch } = useQuery({
        queryKey: queryKeys.profiles.search(term),
        queryFn: () => searchProfiles(term),
    });
    if (isPending) return <TextSkeleton lines={3} />;
    if (isError && !data)
        return (
            <LoadFailed
                title="This didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (!data || data.data.length === 0) {
        return <EmptyNote>Nobody by that name yet.</EmptyNote>;
    }
    return (
        <ul
            className={cardClass("grid gap-0.5 p-1.5 sm:grid-cols-2", {
                padding: "none",
            })}
        >
            {data.data.map((profile) => (
                <li key={profile.id}>
                    <FriendProfile
                        user={asFriendUser(profile)}
                        density="comfortable"
                    />
                </li>
            ))}
        </ul>
    );
};

interface Person {
    user: FriendUser;
    /** Why they're here: "14 games in common". */
    reason: string;
    /** Some of the games you share. */
    games?: SharedGame[];
}

const COVERS = 5;

/** A person and why they're here. With games in common, a card headed by
 *  their covers: which games is more of a reason to look than how many. */
const PersonLink = ({ user, reason, games = [] }: Person) => {
    const covers = games.filter((game) => game.coverUrl).slice(0, COVERS);
    const carded = covers.length > 0;
    return (
        <Link
            to={`/user/${user.username}`}
            className={
                carded
                    ? cardClass(
                          "group flex h-full flex-col overflow-hidden lift hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
                          { padding: "none" }
                      )
                    : "group block rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            }
        >
            {carded && (
                <span className="grid grid-cols-5 bg-surface-sunken">
                    {covers.map((game) => (
                        <GameCover
                            key={game.id}
                            coverUrl={game.coverUrl}
                            title={game.title}
                            className="aspect-3/4"
                            sizes="90px"
                        />
                    ))}
                </span>
            )}
            <span
                className={cn(
                    "flex items-center gap-3",
                    carded ? "p-3.5" : "py-2.5"
                )}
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
                    <span className="block truncate font-display text-base font-semibold text-content group-hover:text-brand-text">
                        {user.username}
                    </span>
                    <span className="block text-body-sm text-content-secondary">
                        {reason}
                    </span>
                </span>
            </span>
        </Link>
    );
};

const People = ({ people }: { people: Person[] }) => (
    <ul
        className={cn(
            "grid sm:grid-cols-2 lg:grid-cols-3",
            people.some((person) => person.games)
                ? "items-stretch gap-3 sm:gap-4"
                : "sm:gap-x-4"
        )}
    >
        {people.map((person) => (
            <li key={person.user.id}>
                <PersonLink {...person} />
            </li>
        ))}
    </ul>
);

const SharedPlayers = () => {
    const { data, isPending, isError, refetch } = useSharedPlayers();
    if (isPending) return <TextSkeleton lines={3} />;
    if (isError && !data)
        return (
            <LoadFailed
                title="This didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (!data || data.length === 0) {
        return (
            <EmptyNote>
                Nobody yet. Add the games you’ve played and the people who play
                them will show up here.
            </EmptyNote>
        );
    }
    return (
        <People
            people={data.map(({ user, shared, games }) => ({
                user,
                reason: `${formatCountOf(shared, "game")} in common`,
                games,
            }))}
        />
    );
};

const NewMembers = () => {
    const { data, isPending, isError, refetch } = useNewMembers();
    if (isPending) return <TextSkeleton lines={3} />;
    if (isError && !data)
        return (
            <LoadFailed
                title="This didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (!data || data.length === 0) {
        return <EmptyNote>Nobody new this week yet.</EmptyNote>;
    }
    return (
        <People
            people={data.map(({ user, joinedAt }) => ({
                user,
                reason: `Joined ${relativeTime(joinedAt)}`,
            }))}
        />
    );
};

const Section = ({
    title,
    help,
    children,
}: {
    title: string;
    help: string;
    children: ReactNode;
}) => (
    <section className="flex flex-col gap-3">
        <div className="pb-1">
            <h2 className="font-display text-section text-content">{title}</h2>
            <p className="mt-1 text-label text-content-muted">{help}</p>
        </div>
        {children}
    </section>
);

const Matches = () => {
    const { data, isPending, isError, refetch } = useTasteMatches();
    if (isPending) return <TextSkeleton lines={4} />;
    if (isError && !data)
        return (
            <LoadFailed
                title="This didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (!data || data.length === 0) {
        return (
            <EmptyNote>
                Nobody yet. Rate a few more games and the people who rate them
                like you will show up here.
            </EmptyNote>
        );
    }
    return (
        <People
            people={data.map(({ user, shared, agreement }) => ({
                user,
                reason: `${agreement}% alike over ${formatCountOf(shared, "game")}`,
            }))}
        />
    );
};

/** Finding people: by name, and by the games you rate alike. */
const PeoplePage = () => {
    usePageMeta({
        title: "People",
        description: "Find people on PlayRates who play and rate like you.",
    });
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const [term, setTerm] = useState("");
    const hintId = useId();
    const search = useDebouncedValue(term.trim(), 250);

    return (
        <>
            <PageHeader title="People" />
            <div className="flex flex-col gap-10">
                <label className="flex flex-col gap-2 sm:max-w-md">
                    <span className="text-label text-content-secondary">
                        Search by username
                    </span>
                    <Input
                        type="search"
                        value={term}
                        onChange={(event) => setTerm(event.target.value)}
                        placeholder="Username"
                        autoComplete="off"
                        maxLength={200}
                        aria-describedby={
                            term.trim().length === 1 ? hintId : undefined
                        }
                    />
                    {term.trim().length === 1 && (
                        <span
                            id={hintId}
                            className="text-label text-content-muted"
                        >
                            Type two letters or more to search.
                        </span>
                    )}
                </label>

                {search.length >= 2 ? (
                    <Results term={search} />
                ) : user ? (
                    <>
                        <Section
                            title="Plays what you play"
                            help="People who’ve logged the same games as you. Public profiles only."
                        >
                            <SharedPlayers />
                        </Section>
                        <Section
                            title="Rate like you"
                            help="From the games you have both rated, three at least. Public profiles only."
                        >
                            <Matches />
                        </Section>
                        <Section
                            title="New this week"
                            help="Joined in the last seven days."
                        >
                            <NewMembers />
                        </Section>
                    </>
                ) : (
                    <div className="flex flex-col items-start gap-3">
                        <p className="text-body-sm text-content-secondary">
                            Sign up to see who plays and rates the games you do.
                        </p>
                        <Button
                            onClick={() => openSignup()}
                            className="w-full sm:w-auto"
                        >
                            Join PlayRates
                        </Button>
                    </div>
                )}
            </div>
        </>
    );
};

export default PeoplePage;
