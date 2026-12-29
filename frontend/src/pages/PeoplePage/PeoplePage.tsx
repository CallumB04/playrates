import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import type { FriendUser, PeopleLikeYou, Profile } from "@playrates/shared";
import { queryKeys, searchProfiles } from "../../api";
import FriendProfile from "../../components/FriendProfile";
import Button from "../../components/ui/Button";
import { cardClass } from "../../components/ui/cardClass";
import { EmptyNote } from "../../components/ui/EmptyPlate";
import { SearchInput } from "../../components/ui/Input";
import LoadFailed from "../../components/ui/LoadFailed";
import Skeleton, { TextSkeleton } from "../../components/ui/Skeleton";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useAuth } from "../../contexts/AuthContext";
import { usePeople } from "../../hooks/queries/useFriends";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { usePageMeta } from "../../hooks/usePageMeta";
import { cn } from "../../lib/cn";
import HeroArt from "../HomePage/components/HeroArt";
import { toneFor } from "../HomePage/lib/heroArt";
import { MostActive, NewThisWeek, PeopleRows } from "./components/PeopleRows";
import TopMatch from "./components/TopMatch";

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

/** Finding people: by name, and by the games you both play and rate. */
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
    const searching = search.length >= 2;

    const { data: latest, isError, refetch } = usePeople();
    /* Someone just asked is no longer a suggestion, but they stay put until
       the page is next opened: they'd vanish from under the button. */
    const [held, setHeld] = useState<PeopleLikeYou>();
    const data = held ?? latest;

    const first = data?.people[0];
    // Only ever a real match: nobody is put here for sharing a game.
    const top = first && first.agreement !== null ? first : undefined;
    const rest = data?.people.slice(top ? 1 : 0) ?? [];
    const active = data?.active ?? [];
    const known = new Set(
        [...(data?.people ?? []), ...active].map((p) => p.user.id)
    );
    const fresh = data?.newMembers.filter((m) => !known.has(m.user.id)) ?? [];
    const art = (!searching && top?.art) || undefined;

    return (
        <div className="flex flex-col gap-10 lg:gap-14">
            {/* The search stays where it is whatever is under it, so a
                match giving way to results never moves it mid-word. */}
            <div
                className={cn(
                    "flex flex-col gap-8 text-content lg:gap-24",
                    toneFor(art) === "dark" && "dark"
                )}
            >
                {art && (
                    <HeroArt
                        game={art}
                        titled
                        className="h-[545px] lg:h-[490px]"
                    />
                )}
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <h1 className="font-display text-title">People</h1>
                    <div className="flex flex-col gap-2 lg:w-96">
                        <div className="relative">
                            <Search
                                size={16}
                                aria-hidden
                                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-content-secondary"
                            />
                            <SearchInput
                                value={term}
                                onChange={(event) =>
                                    setTerm(event.target.value)
                                }
                                placeholder="Search by username"
                                aria-label="Search by username"
                                autoComplete="off"
                                maxLength={200}
                                aria-describedby={
                                    term.trim().length === 1
                                        ? hintId
                                        : undefined
                                }
                                className="pl-10.5!"
                            />
                        </div>
                        {term.trim().length === 1 && (
                            <span
                                id={hintId}
                                className="text-label text-content-secondary"
                            >
                                Type two letters or more to search.
                            </span>
                        )}
                    </div>
                </div>
                {!searching && top && (
                    <TopMatch person={top} onAdd={() => setHeld(data)} />
                )}
            </div>

            {searching ? (
                <Results term={search} />
            ) : !user ? (
                <div className="flex flex-col items-start gap-3">
                    <p className="text-body text-content-secondary">
                        Sign up to see who plays and rates the games you do.
                    </p>
                    <Button
                        size="lg"
                        onClick={() => openSignup()}
                        className="w-full sm:w-auto"
                    >
                        Join PlayRates
                    </Button>
                </div>
            ) : data ? (
                <>
                    <MostActive members={active} />
                    <PeopleRows
                        title={top ? "More like you" : "Plays what you play"}
                        people={rest}
                    />
                    <NewThisWeek members={fresh} />
                </>
            ) : isError ? (
                <LoadFailed
                    title="This didn’t load"
                    onRetry={() => void refetch()}
                />
            ) : (
                <div aria-busy className="flex flex-col gap-5">
                    <Skeleton className="h-60 w-full rounded-lg" />
                    <TextSkeleton lines={4} />
                </div>
            )}
        </div>
    );
};

export default PeoplePage;
