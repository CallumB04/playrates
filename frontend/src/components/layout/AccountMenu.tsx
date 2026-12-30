import { useRef, useState } from "react";
import { popoverClass } from "../ui/popover";
import { Link } from "react-router-dom";
import {
    LogOut,
    Moon,
    Settings,
    Shield,
    Store,
    Sun,
    UserPlus,
    UserRound,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext";
import { GAME_STATUSES, STATUS_PRESENTATION } from "../../constants/gameStatus";
import type { MyProfile } from "@playrates/shared";
import ProfilePicture from "../ProfilePicture";
import AvatarFrame from "../progress/AvatarFrame";
import LevelChip from "../progress/LevelChip";
import TokenAmount from "../progress/TokenAmount";
import XpBar from "../progress/XpBar";
import { useProgressQuery } from "../../hooks/queries/useProgress";
import { useInviteFor } from "../progress/useInviteFor";
import { cn } from "../../lib/cn";
import { shelfPath } from "../../lib/profilePaths";
import { useDismiss } from "../../hooks/useDismiss";
import { MENU_ITEM as ITEM } from "./menuItem";
import { useMenuTheme } from "../../hooks/useMenuTheme";

/** Your level, how far into it, and your tokens: the way to /progress. */
const ProgressRow = ({ onNavigate }: { onNavigate: () => void }) => {
    const { data } = useProgressQuery();
    if (!data) return <div className="mb-1.5 border-b border-subtle pb-2" />;
    return (
        <div className="mb-1.5 border-b border-subtle px-1 pb-2">
            <Link
                to="/progress"
                onClick={onNavigate}
                role="menuitem"
                className="block rounded-sm px-1.5 py-2 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-brand"
            >
                <span className="flex items-center justify-between gap-2">
                    <span className="text-label font-semibold text-content">
                        Level {data.level.level}
                    </span>
                    <TokenAmount
                        amount={data.tokens}
                        className="text-label-sm"
                    />
                </span>
                <XpBar
                    level={data.level}
                    labelled={false}
                    size="sm"
                    className="mt-1.5"
                />
            </Link>
        </div>
    );
};

/** The avatar, and the account menu behind it. */
const AccountMenu = ({
    user,
    onSignOut,
}: {
    user: MyProfile;
    onSignOut: () => void;
}) => {
    // Outside the menu, so what they open outlives the menu closing.
    const invite = useInviteFor(user);
    const [open, setOpen] = useState(false);
    const menuTheme = useMenuTheme();
    const wrapRef = useRef<HTMLDivElement>(null);
    const { theme, toggleTheme } = useTheme();

    useDismiss([wrapRef], () => setOpen(false), {
        enabled: open,
        escape: true,
    });

    return (
        // The bell glyph's padding on this side, as margin: 8px in a 36px
        // box plus the glyph's own 1.7px, 12px plus it in a 44px one.
        <div ref={wrapRef} className="relative ml-2.5 sm:ml-3.5 xl:ml-0">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label="Account menu"
                className={cn(
                    "group relative block rounded-full lift focus-visible:outline-none",
                    "before:absolute before:-inset-1 before:content-[''] sm:before:hidden"
                )}
            >
                {/* The ring round the picture only, not the level on it:
                    focus wears it too, in place of the button's outline,
                    which ran round the level and under it. */}
                <span
                    className={cn(
                        "flex rounded-full ring-offset-2 ring-offset-surface transition-shadow",
                        open
                            ? "ring-2 ring-brand"
                            : "group-hover:ring-2 group-hover:ring-subtle group-focus-visible:ring-2 group-focus-visible:ring-brand"
                    )}
                >
                    <AvatarFrame frame={user.frame} size="sm">
                        <ProfilePicture
                            variant="nav"
                            file={user.avatarUrl ?? ""}
                            accent={user.accent}
                            username={user.username}
                            link={false}
                        />
                    </AvatarFrame>
                </span>
                <LevelChip
                    level={user.level}
                    className="absolute -right-1 -bottom-1"
                />
            </button>

            {open && (
                <div
                    role="menu"
                    className={popoverClass(
                        cn(
                            "absolute top-[calc(100%+0.6rem)] right-0 z-40 w-60 p-1.5 [--pop-origin:top_right]",
                            /* In the sticky header the page cannot scroll to
                               a tall menu, so on a phone it scrolls itself. */
                            "max-sm:max-h-[calc(100dvh-5.5rem)] max-sm:overflow-y-auto",
                            menuTheme
                        ),
                        "menu"
                    )}
                >
                    <p className="truncate px-2.5 pt-1.5 text-label text-content-muted">
                        {user.username}
                    </p>
                    <ProgressRow onNavigate={() => setOpen(false)} />
                    <Link
                        to={`/user/${user.username}`}
                        onClick={() => setOpen(false)}
                        className={ITEM}
                        role="menuitem"
                    >
                        <UserRound size={15} aria-hidden /> Your profile
                    </Link>
                    <Link
                        to="/shop"
                        onClick={() => setOpen(false)}
                        className={ITEM}
                        role="menuitem"
                    >
                        <Store size={15} aria-hidden /> Shop
                    </Link>
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            invite.open();
                        }}
                        className={cn(ITEM, "cursor-pointer")}
                    >
                        <UserPlus size={15} aria-hidden /> Invite friends
                    </button>

                    {/* The shelves. Backlog used to be a top-level nav item,
                        which gave one of the four states a promotion the
                        other three never earned. */}
                    <div className="my-1.5 border-y border-subtle py-1.5">
                        {GAME_STATUSES.map((status) => {
                            const {
                                label,
                                mark: Icon,
                                markTone,
                            } = STATUS_PRESENTATION[status];
                            return (
                                <Link
                                    key={status}
                                    to={shelfPath(user.username, status)}
                                    onClick={() => setOpen(false)}
                                    className={ITEM}
                                    role="menuitem"
                                >
                                    <Icon
                                        size={15}
                                        aria-hidden
                                        className={cn("shrink-0", markTone)}
                                    />
                                    {label}
                                </Link>
                            );
                        })}
                    </div>

                    <Link
                        to="/settings"
                        onClick={() => setOpen(false)}
                        className={ITEM}
                        role="menuitem"
                    >
                        <Settings size={15} aria-hidden /> Settings
                    </Link>
                    {/* Here, where sites keep it, rather than on the
                        profile page. The menu stays open to show it took. */}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={toggleTheme}
                        className={cn(ITEM, "cursor-pointer")}
                    >
                        {theme === "dark" ? (
                            <Sun
                                size={15}
                                aria-hidden
                                className="animate-swap-in"
                            />
                        ) : (
                            <Moon
                                size={15}
                                aria-hidden
                                className="animate-swap-in"
                            />
                        )}
                        {theme === "dark" ? "Day mode" : "Night mode"}
                    </button>
                    {user.isAdmin && (
                        <Link
                            to="/admin"
                            onClick={() => setOpen(false)}
                            className={ITEM}
                            role="menuitem"
                        >
                            <Shield size={15} aria-hidden /> Admin
                        </Link>
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onSignOut();
                        }}
                        className={cn(
                            ITEM,
                            "cursor-pointer text-danger hover:bg-danger-subtle hover:text-danger"
                        )}
                    >
                        <LogOut size={15} aria-hidden /> Log out
                    </button>
                </div>
            )}
            {invite.sheet}
        </div>
    );
};

export default AccountMenu;
