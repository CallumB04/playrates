import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
    CalendarDays,
    Ellipsis,
    Gamepad2,
    House,
    LogIn,
    UserGroup,
    type LucideIcon,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import Skeleton from "../ui/Skeleton";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useSetupSteps } from "../../hooks/useSetupSteps";
import { useSignOut } from "../../hooks/useSignOut";
import { BREAKPOINT, useMediaQuery } from "../../hooks/useMediaQuery";
import { unfinished } from "../../lib/setupChecklist";
import { isCurrent } from "../../lib/navMatch";
import { cn } from "../../lib/cn";
import ProfilePicture from "../ProfilePicture";
import AvatarFrame from "../progress/AvatarFrame";
import MoreSheet from "./MoreSheet";
import { useInviteFor } from "../progress/useInviteFor";
import { useFeedbackPopup } from "../feedback/useFeedbackPopup";

const TAB =
    "group relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 transition-colors";

/* Each icon's word, for a screen reader only: on screen the words made the
   bar look busy, and the icons are the ones every phone uses. */
const WORD = "sr-only";

/** The tile behind the icon that marks where you are. */
const Mark = ({
    active,
    children,
}: {
    active: boolean;
    children: ReactNode;
}) => (
    <span
        className={cn(
            "grid h-10 w-14 place-items-center rounded-md transition-colors duration-200",
            active ? "bg-surface-active" : "group-hover:bg-surface-hover"
        )}
    >
        {children}
    </span>
);

const tone = (active: boolean) =>
    active ? "text-content" : "text-content-muted";

/** Again on the tab you are on goes back to the top, as a phone's own apps
 *  do; the link alone would do nothing. */
const toTopIfHere = (active: boolean) => (event: React.MouseEvent) => {
    if (!active) return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

const NavTab = ({
    to,
    label,
    icon: Icon,
    active,
}: {
    to: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
}) => (
    <Link
        to={to}
        aria-current={active ? "page" : undefined}
        onClick={toTopIfHere(active)}
        className={cn(TAB, tone(active))}
    >
        <Mark active={active}>
            <Icon size={22} strokeWidth={active ? 2.25 : 1.9} aria-hidden />
        </Mark>
        <span className={WORD}>{label}</span>
    </Link>
);

/**
 * The phone and tablet's main navigation, below `lg` where the header has no
 * room for its links. Destinations, not actions, as icons alone: six fit
 * a small phone at well over a thumb's width each. The rest of what
 * the old menu held is behind More.
 */
const TabBar = () => {
    const { user, session, isLoading } = useAuth();
    const { openLogin, openSignup } = useAccountForm();
    const signOut = useSignOut();
    const setup = unfinished(useSetupSteps());
    const { pathname, search } = useLocation();
    const [moreOpen, setMoreOpen] = useState(false);
    const invite = useInviteFor(user);
    const feedback = useFeedbackPopup();

    useEffect(() => setMoreOpen(false), [pathname, search]);

    /* The bar hides from lg; a sheet left open there would keep its scroll
       lock with nothing on screen to close it. */
    const pastLg = useMediaQuery(BREAKPOINT.lg);
    useEffect(() => {
        if (pastLg) setMoreOpen(false);
    }, [pastLg]);

    const here = (to: string, exact = false) =>
        isCurrent(to, exact, pathname, search);
    const profileTo = user ? `/user/${user.username}` : "";
    // Lit on its views too, not only the profile itself.
    const onProfile = !!user && here(profileTo);
    // The pages only More leads to, so somewhere on the bar is lit.
    const onMore =
        here("/settings") ||
        here("/admin") ||
        here("/progress") ||
        here("/shop");

    return (
        <>
            <nav
                aria-label="Main"
                className="fixed inset-x-0 bottom-0 z-40 border-t border-subtle bg-surface/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden"
            >
                <div className="mx-auto flex h-tabbar max-w-xl items-stretch px-1">
                    <NavTab
                        to="/"
                        label="Home"
                        icon={House}
                        active={here("/", true)}
                    />
                    <NavTab
                        to="/library"
                        label="Library"
                        icon={Gamepad2}
                        active={here("/library")}
                    />
                    <NavTab
                        to="/community"
                        label="Community"
                        icon={UserGroup}
                        active={here("/community")}
                    />
                    <NavTab
                        to="/events"
                        label="Events"
                        icon={CalendarDays}
                        active={here("/events")}
                    />

                    {user ? (
                        <Link
                            to={profileTo}
                            aria-current={onProfile ? "page" : undefined}
                            onClick={toTopIfHere(onProfile)}
                            className={cn(TAB, tone(onProfile))}
                        >
                            <Mark active={onProfile}>
                                {/* The word says it; the picture's
                                    initial or alt text would be read first. */}
                                <span
                                    aria-hidden
                                    className={cn(
                                        // A box of its own: as an inline span
                                        // its ring sat out of round on a framed
                                        // picture.
                                        "inline-flex rounded-full ring-offset-1 ring-offset-surface",
                                        onProfile && "ring-2 ring-brand"
                                    )}
                                >
                                    <AvatarFrame frame={user.frame} size="sm">
                                        <ProfilePicture
                                            variant="tab"
                                            file={user.avatarUrl ?? ""}
                                            accent={user.accent}
                                            username={user.username}
                                            link={false}
                                        />
                                    </AvatarFrame>
                                </span>
                            </Mark>
                            <span className={WORD}>Profile</span>
                        </Link>
                    ) : isLoading ? (
                        // The profile still on its way: the tab it will be,
                        // not Log in for someone who just did.
                        <span aria-hidden className={cn(TAB, tone(false))}>
                            <Mark active={false}>
                                <Skeleton round className="size-6" />
                            </Mark>
                            <span className={WORD}>Profile</span>
                        </span>
                    ) : (
                        <button
                            type="button"
                            onClick={openLogin}
                            className={cn(TAB, tone(false))}
                        >
                            <Mark active={false}>
                                <LogIn
                                    size={22}
                                    strokeWidth={1.9}
                                    aria-hidden
                                />
                            </Mark>
                            <span className={WORD}>Log in</span>
                        </button>
                    )}

                    <button
                        type="button"
                        aria-haspopup="dialog"
                        aria-expanded={moreOpen}
                        onClick={() => setMoreOpen(true)}
                        className={cn(TAB, tone(onMore || moreOpen))}
                    >
                        <Mark active={onMore || moreOpen}>
                            <span className="relative">
                                <Ellipsis size={22} aria-hidden />
                                {/* Setup lives in here on a phone; an open
                                    list only pulls if it can be seen. */}
                                {setup && (
                                    <span
                                        aria-hidden
                                        className="absolute -top-0.5 -right-1 size-2 rounded-full bg-brand ring-2 ring-surface"
                                    />
                                )}
                            </span>
                        </Mark>
                        <span className={WORD}>More</span>
                        {setup && (
                            <span className="sr-only">
                                , profile setup unfinished
                            </span>
                        )}
                    </button>
                </div>
            </nav>

            {moreOpen && (
                <MoreSheet
                    user={user}
                    awaitingProfile={isLoading && !!session}
                    setup={setup}
                    onClose={() => setMoreOpen(false)}
                    onInvite={invite.open}
                    onFeedback={feedback.open}
                    onSignIn={openLogin}
                    onSignUp={openSignup}
                    onSignOut={signOut}
                />
            )}
            {invite.sheet}
            {feedback.popup}
        </>
    );
};

export default TabBar;
