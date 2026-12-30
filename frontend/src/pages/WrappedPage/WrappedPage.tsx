import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { WRAPPED_FIRST_YEAR, WRAPPED_MIN_GAMES } from "@playrates/shared";
import NotFoundPage from "../NotFoundPage";
import { ApiError } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { useProfile } from "../../hooks/queries/useProfiles";
import { useFriendRelation } from "../../hooks/queries/useFriends";
import { useWrapped } from "../../hooks/queries/useWrapped";
import { usePageMeta } from "../../hooks/usePageMeta";
import PageShell from "../../components/layout/PageShell";
import EmptyPlate from "../../components/ui/EmptyPlate";
import LoadFailed from "../../components/ui/LoadFailed";
import { Skeleton } from "../../components/ui/Skeleton";
import { buttonClass } from "../../components/ui/buttonClass";
import { recordUse } from "../../lib/featureUse";
import { profilePath } from "../../lib/profilePaths";
import { PrivateProfile } from "../ProfilePage/components/PrivateProfile";
import WrappedStory from "./components/WrappedStory";
import Stage from "./components/Stage";

const statusOf = (error: unknown) =>
    error instanceof ApiError ? error.status : undefined;

/** Someone's year in games, as story slides. Kept out of search engines:
 *  it's personal, and the server's head says the same. */
const WrappedPage = () => {
    const { username = "", year: yearParam = "" } = useParams();
    const year = Number(yearParam);
    const valid = Number.isInteger(year) && year >= WRAPPED_FIRST_YEAR;
    const { user } = useAuth();
    const {
        data: wrapped,
        error,
        refetch,
    } = useWrapped(username, valid ? year : null);
    const { data: profile } = useProfile(username);
    const name = profile?.username ?? username;
    const isOwner = !!user && user.username === name;

    const reader = user?.id;
    const shown = !!wrapped?.eligible;
    useEffect(() => {
        if (reader && shown) recordUse({ feature: "wrapped", username, year });
    }, [reader, shown, username, year]);

    usePageMeta({
        title: `${name}’s PlayRates Wrapped ${yearParam}`,
        noindex: true,
    });

    if (!valid || statusOf(error) === 404) {
        return (
            <PageShell>
                <NotFoundPage />
            </PageShell>
        );
    }
    if (statusOf(error) === 403) {
        return (
            <PrivateWrapped
                username={name}
                unshared={
                    error instanceof ApiError &&
                    error.code === "wrapped_private"
                }
            />
        );
    }

    const stage = {
        username: name,
        year,
        isOwner,
        avatarUrl: profile?.avatarUrl,
        accent: profile?.accent,
    };

    if (error && !wrapped) {
        return (
            <Stage {...stage}>
                <div className="flex flex-1 flex-col justify-center py-12">
                    <LoadFailed
                        title="This Wrapped didn’t load"
                        onRetry={() => void refetch()}
                    />
                </div>
            </Stage>
        );
    }

    if (!wrapped) {
        return (
            <Stage {...stage}>
                <div
                    aria-busy
                    className="flex flex-1 flex-col justify-center gap-5 py-12"
                >
                    <Skeleton className="h-4 w-32 rounded-xs" />
                    <Skeleton className="h-28 w-3/4 rounded-md" />
                </div>
            </Stage>
        );
    }

    if (!wrapped.eligible) {
        return (
            <Stage {...stage}>
                <section className="flex flex-1 animate-slide-in flex-col justify-center gap-5 py-12">
                    <h2 className="max-w-[18ch] font-display text-title text-content">
                        Not enough games from {year} for a Wrapped yet
                    </h2>
                    <p className="max-w-[44ch] text-body text-content-secondary">
                        {isOwner
                            ? `It takes ${WRAPPED_MIN_GAMES} games you started or finished in ${year}. Add those dates to your logs and yours will be ready.`
                            : `It takes ${WRAPPED_MIN_GAMES} games started or finished in ${year}, and ${name} doesn’t have that many yet.`}
                    </p>
                    {isOwner ? (
                        <Link
                            to="/me/games"
                            className={buttonClass(
                                "primary",
                                "w-full sm:w-auto",
                                "touch"
                            )}
                        >
                            Go to your games
                            <ArrowRight size={16} aria-hidden />
                        </Link>
                    ) : (
                        <Link
                            to={profilePath(name)}
                            className={buttonClass(
                                "secondary",
                                "w-full sm:w-auto",
                                "touch"
                            )}
                        >
                            <ArrowLeft size={16} aria-hidden />
                            Back to {name}’s profile
                        </Link>
                    )}
                </section>
            </Stage>
        );
    }

    return (
        <WrappedStory wrapped={wrapped} profile={profile} isOwner={isOwner} />
    );
};

/** Refused: its owner keeps it to themself, or for a hidden profile, said as
 *  the profile itself says it. */
const PrivateWrapped = ({
    username,
    unshared,
}: {
    username: string;
    unshared: boolean;
}) => {
    const { user } = useAuth();
    const { data: profile } = useProfile(username);
    const { relation } = useFriendRelation(profile?.id);
    const visibility = profile?.profileVisibility;

    return (
        <PageShell>
            <Link
                to={profilePath(username)}
                className={buttonClass("ghost", "self-start", "md")}
            >
                <ArrowLeft size={16} aria-hidden />
                Back to {username}’s profile
            </Link>
            {unshared ? (
                <EmptyPlate
                    title={`${username} hasn’t shared their Wrapped`}
                    body="Only they can see it."
                />
            ) : (
                <PrivateProfile
                    username={username}
                    // Refused, so it isn't open to everyone, whatever an older
                    // copy of the profile says.
                    visibility={
                        visibility === "friends" ? "friends" : "private"
                    }
                    signedIn={!!user}
                    relation={relation}
                />
            )}
        </PageShell>
    );
};

export default WrappedPage;
