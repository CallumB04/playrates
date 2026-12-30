import { useState, type ReactNode } from "react";
import type { Profile } from "@playrates/shared";
import { useAuth } from "../../../contexts/AuthContext";
import EmptyPlate from "../../../components/ui/EmptyPlate";
import { Skeleton } from "../../../components/ui/Skeleton";
import WrappedCard from "../../../components/wrapped/LazyWrappedCard";
import { BREAKPOINT, useMediaQuery } from "../../../hooks/useMediaQuery";
import { useScrollToHash } from "../../../hooks/useScrollToHash";
import { cn } from "../../../lib/cn";
import { releaseBell } from "../../../lib/bellAfterWelcome";
import { onlineVisibilityOf } from "../../../lib/onlineVisibility";
import AboutCard from "../components/AboutCard";
import FavouriteGames from "../components/FavouriteGames";
import FavouritesEditor from "../components/FavouritesEditor";
import Gaming25Card from "../components/Gaming25Card";
import PinnedLists from "../components/PinnedLists";
import Gaming25Prompt from "../components/Gaming25Prompt";
import PinnedReviews from "../components/PinnedReviews";
import WishlistTop, { WISHLIST_TOP } from "../components/WishlistTop";
import { ABOUT_ROWS, aboutLines } from "../lib/about";
import { useEditParam } from "../lib/useEditParam";
import {
    aboutHeight,
    GAMING_25_HEIGHTS,
    GAMING_25_PROMPT_HEIGHTS,
    gamesHeights,
    listsHeights,
    planProfile,
    promptHeights,
    reviewsHeights,
    WRAPPED_HEIGHT,
    type Movable,
    type Part,
} from "../lib/profileLayout";
import { useProfileParts, type useTopGames } from "../lib/useProfileParts";

interface ProfileViewProps {
    profile: Profile;
    isOwner: boolean;
    canSee: boolean;
    topGames: ReturnType<typeof useTopGames>;
    friendsSince?: string;
    onEditProfile: () => void;
}

/** The owner's side of About: nothing for anyone else. */
const useAboutOwner = (isOwner: boolean, onEdit: () => void) => {
    const { user } = useAuth();
    return isOwner && user
        ? { onEdit, hideOnline: onlineVisibilityOf(user) === "private" }
        : undefined;
};

/** The About on its own, owner's buttons and all. Used past a hidden
 *  profile's header too, since each of its fields has a visibility of its
 *  own. */
export const ProfileAbout = ({
    profile,
    isOwner,
    onEditProfile,
}: Pick<ProfileViewProps, "profile" | "isOwner" | "onEditProfile">) => (
    <AboutCard
        profile={profile}
        owner={useAboutOwner(isOwner, onEditProfile)}
    />
);

const Waiting = () => (
    <div className="grid gap-11 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="aspect-3/4 rounded-md" />
            ))}
        </div>
        <Skeleton className="h-44 rounded-md" />
    </div>
);

const COLUMN = "flex min-w-0 flex-col gap-11 lg:gap-14";

/**
 * What they love and who they are. The parts a member has decide where each
 * goes (profileLayout.ts), so the two columns end near level whether there's
 * a wall of pins or three games and a date; About is always near the top.
 */
const ProfileView = ({
    profile,
    isOwner,
    canSee,
    topGames,
    friendsSince,
    onEditProfile,
}: ProfileViewProps) => {
    const [editing, setEditing] = useState(false);
    const { username } = profile;
    // `?edit=favourites`: the welcome’s last page sends a newcomer here.
    const [asked, answered] = useEditParam("favourites");
    const owner = useAboutOwner(isOwner, onEditProfile);
    const parts = useProfileParts(profile, { isOwner, canSee });
    const twoColumns = useMediaQuery(BREAKPOINT.lg);
    const waiting = !canSee || topGames.isLoading || parts.isLoading;
    useScrollToHash();

    if (waiting) return <Waiting />;

    const { favourites, playing, recent } = topGames;
    const rows = [favourites, playing, recent].flatMap((games) =>
        games.length > 0 ? games.length : []
    );
    const { gaming25, lists, reviews, wishlist } = parts;
    const lines = aboutLines(profile, {
        hideOnline: owner?.hideOnline,
        friendsSince,
    });
    const links = ABOUT_ROWS.filter(
        (row) => row.group === "socials" && profile.about[row.field]
    );
    const hasAbout =
        !!owner || !!profile.bio || lines.length > 0 || links.length > 0;

    const promptGaming25 = isOwner && !gaming25?.picks.length;
    const prompts =
        parts.promptLists || parts.promptReviews ? (
            <div
                key="pin_prompts"
                className="grid gap-3 *:only:col-span-full lg:in-data-[column=main]:grid-cols-2"
            >
                {parts.promptReviews && (
                    <PinnedReviews username={username} reviews={[]} isOwner />
                )}
                {parts.promptLists && (
                    <PinnedLists username={username} lists={[]} isOwner />
                )}
            </div>
        ) : null;

    const drawn: Record<Movable, ReactNode> = {
        gaming_25: promptGaming25 ? (
            <Gaming25Prompt
                key="gaming_25"
                username={username}
                main={rows.length > 0}
            />
        ) : (
            !!gaming25?.picks.length && (
                <Gaming25Card
                    key="gaming_25"
                    username={username}
                    grid={gaming25}
                />
            )
        ),
        pinned_lists: lists.length > 0 && (
            <PinnedLists
                key="pinned_lists"
                username={username}
                lists={lists}
                isOwner={isOwner}
            />
        ),
        pinned_reviews: reviews.length > 0 && (
            <PinnedReviews
                key="pinned_reviews"
                username={username}
                reviews={reviews}
                isOwner={isOwner}
            />
        ),
        wishlist: !!wishlist?.data.length && (
            <WishlistTop
                key="wishlist"
                username={username}
                isOwner={isOwner}
                wishlist={wishlist}
            />
        ),
        pin_prompts: prompts,
    };
    const heights = {
        gaming_25: promptGaming25
            ? GAMING_25_PROMPT_HEIGHTS
            : GAMING_25_HEIGHTS,
        pinned_lists: listsHeights(lists.length),
        pinned_reviews: reviewsHeights(reviews.length),
        wishlist: gamesHeights(
            Math.min(wishlist?.data.length ?? 0, WISHLIST_TOP)
        ),
        pin_prompts: promptHeights(
            Number(parts.promptLists) + Number(parts.promptReviews)
        ),
    };
    // Three covers across the whole page would stand taller than the screen.
    const spans: Record<Movable, boolean> = {
        // Only one that's filled in has enough to show across the page.
        gaming_25: !promptGaming25,
        pinned_lists: lists.length > 1,
        pinned_reviews: true,
        wishlist: wishlist?.data.length !== 3,
        pin_prompts: true,
    };
    const movable: Part[] = [
        "gaming_25" as const,
        // In the order its owner chose, in Edit profile.
        ...profile.sectionOrder.flatMap((key) =>
            key === "favourites" ? [] : key
        ),
        "pin_prompts" as const,
    ].flatMap((key) =>
        drawn[key] ? { key, heights: heights[key], spans: spans[key] } : []
    );

    const plan = planProfile({
        games: rows.length > 0 ? rows : isOwner ? [1] : [],
        side:
            (hasAbout
                ? aboutHeight({
                      bio: profile.bio,
                      lines: lines.length,
                      links: links.length,
                  })
                : 0) + (parts.hasWrapped ? WRAPPED_HEIGHT : 0),
        parts: movable,
        twoColumns,
        besideGames: parts.hasWrapped,
    });

    const hasGames = rows.length > 0 || isOwner;
    const nothing = !hasGames && movable.length === 0;
    const hasMain = plan.main.length > 0 || nothing;

    return (
        <div
            className={cn(
                "grid gap-y-11 lg:gap-x-14 lg:gap-y-14",
                plan.hasSide &&
                    "lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr_auto]"
            )}
        >
            {hasGames && (
                <div
                    className={cn(
                        "min-w-0",
                        plan.wideGames && "lg:col-span-full"
                    )}
                >
                    <FavouriteGames
                        username={username}
                        favourites={favourites}
                        playing={playing}
                        recent={recent}
                        onEdit={isOwner ? () => setEditing(true) : undefined}
                    />
                </div>
            )}
            {/* Second on a phone: who someone is, straight after what they
                love. */}
            {plan.hasSide && (
                <div
                    data-column="side"
                    className={cn(
                        COLUMN,
                        "lg:col-start-2",
                        plan.wideGames
                            ? "lg:row-start-2"
                            : "lg:row-span-2 lg:row-start-1"
                    )}
                >
                    {parts.hasWrapped && (
                        // Past the games' heading, so its top is level
                        // with their covers.
                        <div className={cn(rows.length > 0 && "lg:pt-[46px]")}>
                            <WrappedCard
                                username={username}
                                isOwner={isOwner}
                            />
                        </div>
                    )}
                    {hasAbout && (
                        <AboutCard
                            profile={profile}
                            owner={owner}
                            friendsSince={friendsSince}
                        />
                    )}
                    {plan.side.map((key) => drawn[key])}
                </div>
            )}
            {hasMain && (
                <div
                    data-column="main"
                    className={cn(
                        COLUMN,
                        plan.hasSide && "lg:col-start-1",
                        plan.hasSide &&
                            (hasGames ? "lg:row-start-2" : "lg:row-start-1")
                    )}
                >
                    {plan.main.map((key) => drawn[key])}
                    {nothing && (
                        <EmptyPlate
                            title={`${username} is just getting started`}
                        />
                    )}
                </div>
            )}

            {plan.under.length > 0 && (
                <div
                    data-column="main"
                    className={cn(COLUMN, "lg:col-span-full lg:row-start-3")}
                >
                    {plan.under.map((key) => drawn[key])}
                </div>
            )}

            {(editing || (asked && isOwner)) && (
                <FavouritesEditor
                    current={favourites}
                    onClose={() => {
                        setEditing(false);
                        answered();
                        releaseBell();
                    }}
                />
            )}
        </div>
    );
};

export default ProfileView;
