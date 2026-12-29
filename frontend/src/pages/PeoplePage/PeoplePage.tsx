import { useEffect, useId, useRef, useState } from "react";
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
    const art = top?.art ?? undefined;
    const waiting = !!user && !data && !isError;

    /* Under the match there's little room for results, least of all over a
       phone's keyboard, so the box goes to the top once there are some. */
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (searching) box.current?.scrollIntoView({ block: "start" });
    }, [searching]);

    return (
        <div className="flex flex-col gap-10 lg:gap-14">
            <div
                className={cn(
                    "flex flex-col",
                    top || waiting ? "gap-10 lg:gap-14" : "gap-4 lg:gap-6"
                )}
            >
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
                            className="h-[522px] lg:h-[490px]"
                        />
                    )}
                    <h1 className="font-display text-title">People</h1>
                    {top ? (
                        <TopMatch person={top} onAdd={() => setHeld(data)} />
                    ) : (
                        waiting && (
                            <Skeleton className="h-60 w-full rounded-lg lg:h-44" />
                        )
                    )}
                </div>
                <div
                    ref={box}
                    className="flex scroll-mt-24 flex-col gap-2 lg:max-w-[480px]"
                >
                    <div className="relative">
                        <Search
                            size={16}
                            aria-hidden
                            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-content-secondary"
                        />
                        <SearchInput
                            value={term}
                            onChange={(event) => setTerm(event.target.value)}
                            placeholder="Search by username"
                            aria-label="Search by username"
                            autoComplete="off"
                            maxLength={200}
                            aria-describedby={
                                term.trim().length === 1 ? hintId : undefined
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

            {searching ? (
                // Tall enough for the box to reach the top whatever's found.
                <div className="min-h-[80dvh]">
                    <Results term={search} />
                </div>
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
                <div aria-busy>
                    <TextSkeleton lines={4} />
                </div>
            )}
        </div>
    );
};

export default PeoplePage;
