import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, Grid3x3, Share2 } from "lucide-react";
import {
    GAMING_25_CENTRE,
    GAMING_25_SIZE,
    gaming25Trail,
    type Gaming25,
    type Gaming25Category,
} from "@playrates/shared";
import NotFoundPage from "../NotFoundPage";
import { ApiError, gaming25ImageUrl } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useGaming25, useGaming25Love } from "../../hooks/queries/useGaming25";
import { usePageMeta } from "../../hooks/usePageMeta";
import Breadcrumbs from "../../components/ui/Breadcrumbs";
import Button from "../../components/ui/Button";
import { buttonClass } from "../../components/ui/buttonClass";
import LoveButton from "../../components/ui/LoveButton";
import EmptyPlate from "../../components/ui/EmptyPlate";
import LoadFailed from "../../components/ui/LoadFailed";
import { Skeleton } from "../../components/ui/Skeleton";
import { cardClass } from "../../components/ui/cardClass";
import ProfilePicture from "../../components/ProfilePicture";
import Gaming25Grid from "../../components/gaming25/Gaming25Grid";
import Gaming25PickSheet from "../../components/gaming25/Gaming25PickSheet";
import ShareSheet from "../../components/share/ShareSheet";
import { gaming25Path, profilePath } from "../../lib/profilePaths";
import { whyCannotLove } from "../../lib/voting";
import { cn } from "../../lib/cn";
import HeroArt from "../HomePage/components/HeroArt";
import { profileArt } from "../ProfilePage/lib/profileArt";

const statusOf = (error: unknown) =>
    error instanceof ApiError ? error.status : undefined;

/** Someone's Gaming 25: theirs to fill in, everyone else's to love. */
const Gaming25Page = () => {
    const { username = "" } = useParams();
    const { data: grid, isLoading, error, refetch } = useGaming25(username);

    usePageMeta({
        title: `${username}’s Gaming 25`,
        noindex: !grid || grid.picks.length === 0,
    });

    if (statusOf(error) === 404) return <NotFoundPage />;
    if (statusOf(error) === 403) {
        return (
            <EmptyPlate
                title={`${username}’s Gaming 25 is private`}
                body="It’s only for the people who can see their profile."
            />
        );
    }
    if (error && !grid)
        return (
            <LoadFailed
                title="This Gaming 25 didn’t load"
                onRetry={() => void refetch()}
            />
        );
    if (isLoading || !grid) return <Gaming25Skeleton />;
    return <LoadedGaming25 grid={grid} />;
};

type Sharing = "share" | "done" | null;

const LoadedGaming25 = ({ grid }: { grid: Gaming25 }) => {
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const username = grid.owner.username;
    const isOwner = user?.username === username;
    const love = useGaming25Love(username);
    const [picking, setPicking] = useState<Gaming25Category | null>(null);
    const [sharing, setSharing] = useState<Sharing>(null);
    // Whether the viewer has one of their own, to offer them one if not.
    const { data: mine } = useGaming25(
        user?.username ?? "",
        !!user && !isOwner
    );

    const count = grid.picks.length;
    const empty = count === 0;
    // Shared with the sharer's invite on it: "what would yours be?" is the
    // page most likely to bring someone new.
    const url = `${window.location.origin}${gaming25Path(username)}${
        user ? `?ref=${encodeURIComponent(user.username)}` : ""
    }`;

    // The favourite's art, or the next that suits whoever's looking.
    const games = [
        ...grid.picks.filter((pick) => pick.category === GAMING_25_CENTRE),
        ...grid.picks.filter((pick) => pick.category !== GAMING_25_CENTRE),
    ].map((pick) => pick.game);
    const art = profileArt(null, games, !!user?.showSexualContent);

    return (
        <div className="flex flex-col gap-10 lg:gap-14">
            <header
                className={cn(
                    "flex flex-col justify-between gap-8 text-content",
                    art && "dark min-h-[260px] lg:min-h-[290px]"
                )}
            >
                <HeroArt game={art} className="h-[430px] lg:h-[480px]" />
                {/* Over the art, where the usual grey is lost. */}
                <Breadcrumbs
                    trail={gaming25Trail(username)}
                    className="[--content-muted:var(--content)] [--content-secondary:var(--content)]"
                />
                <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
                    <div className="flex min-w-0 items-center gap-4">
                        <ProfilePicture
                            variant="friendRowLarge"
                            file={grid.owner.avatarUrl ?? ""}
                            username={username}
                            accent={grid.owner.accent}
                            link
                        />
                        <div className="min-w-0">
                            <h1 className="font-display text-title text-balance [overflow-wrap:anywhere] text-content">
                                <Link
                                    to={profilePath(username)}
                                    className="hover:text-brand-text"
                                >
                                    {username}
                                </Link>
                                ’s Gaming 25
                            </h1>
                            {count < GAMING_25_SIZE && (
                                <p className="mt-1 text-body-sm text-content-secondary">
                                    {isOwner && empty
                                        ? "Pick a game for each, in any order"
                                        : `${count} of ${GAMING_25_SIZE} picked`}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                        <LoveButton
                            count={grid.loveCount}
                            loved={grid.lovedByViewer}
                            disabledReason={whyCannotLove(
                                user?.username,
                                username
                            )}
                            onJoin={user ? undefined : openSignup}
                            onToggle={() => love.mutateAsync()}
                            className="max-sm:flex-1 max-sm:justify-center"
                        />
                        {!empty && (
                            <Button
                                size="touch"
                                onClick={() => setSharing("share")}
                                className="max-sm:flex-1"
                            >
                                <Share2 size={16} aria-hidden />
                                Share
                            </Button>
                        )}
                    </div>
                </div>
            </header>

            <Gaming25Grid
                picks={grid.picks}
                onPick={isOwner ? setPicking : undefined}
            />

            {!isOwner && (!user || (mine && mine.picks.length === 0)) && (
                <MakeYourOwn
                    signedIn={!!user}
                    username={user?.username}
                    onSignup={openSignup}
                />
            )}

            {picking && (
                <Gaming25PickSheet
                    grid={grid}
                    start={picking}
                    onClose={() => setPicking(null)}
                    onComplete={() => {
                        setPicking(null);
                        setSharing("done");
                    }}
                />
            )}
            {sharing && (
                <ShareSheet
                    title={
                        sharing === "done"
                            ? "Your Gaming 25 is done"
                            : `Share ${isOwner ? "your" : `${username}’s`} Gaming 25`
                    }
                    url={url}
                    text={
                        isOwner
                            ? "Here’s my Gaming 25 on PlayRates"
                            : `${username}’s Gaming 25 on PlayRates`
                    }
                    imageUrl={gaming25ImageUrl(
                        username,
                        grid.updatedAt,
                        "portrait",
                        grid.owner.cardTheme
                    )}
                    fileName={`${username}-gaming-25.png`}
                    noImage="Only public profiles get a picture."
                    onClose={() => setSharing(null)}
                />
            )}
        </div>
    );
};

/** The way in for someone who came by a shared grid: the reason it travels. */
const MakeYourOwn = ({
    signedIn,
    username,
    onSignup,
}: {
    signedIn: boolean;
    username?: string;
    onSignup: () => void;
}) => (
    <section
        className={cardClass(
            "flex flex-col items-start gap-3 sm:flex-row sm:items-center",
            { tone: "feature" }
        )}
    >
        <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-md bg-surface-raised text-brand-text shadow-lip"
        >
            <Grid3x3 size={20} />
        </span>
        <div className="min-w-0 flex-1">
            <h2 className="font-display text-name text-content">
                Make your own Gaming 25
            </h2>
            <p className="text-body-sm text-content-secondary">
                Pick one game for each of 25 categories.
            </p>
        </div>
        {signedIn && username ? (
            <Link
                to={gaming25Path(username)}
                className={buttonClass("primary", "w-full sm:w-auto", "touch")}
            >
                Make your Gaming 25
                <ArrowRight size={16} aria-hidden />
            </Link>
        ) : (
            <Button
                size="touch"
                onClick={onSignup}
                className="w-full sm:w-auto"
            >
                Sign up and make yours
                <ArrowRight size={16} aria-hidden />
            </Button>
        )}
    </section>
);

const Gaming25Skeleton = () => (
    <div className="flex flex-col gap-10 lg:gap-14">
        <div className="dark flex min-h-[260px] items-end lg:min-h-[290px]">
            <HeroArt
                game={undefined}
                waiting
                className="h-[430px] lg:h-[480px]"
            />
            <Skeleton className="h-11 w-72 rounded-sm" />
        </div>
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-7">
            {Array.from({ length: 14 }, (_, i) => (
                <Skeleton key={i} className="aspect-3/4 rounded-sm" />
            ))}
        </div>
    </div>
);

export default Gaming25Page;
