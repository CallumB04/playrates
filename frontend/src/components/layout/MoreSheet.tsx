import { useId, useState } from "react";
import { Link } from "react-router-dom";
import {
    ChevronDown,
    ListChecks,
    LogOut,
    MessageSquareHeart,
    Moon,
    Settings,
    Shield,
    Store,
    Sun,
    UserPlus,
} from "lucide-react";
import type { MyProfile } from "@playrates/shared";
import { useTheme } from "../../contexts/ThemeContext";
import { GAME_STATUSES, STATUS_PRESENTATION } from "../../constants/gameStatus";
import type { SetupStep } from "../../lib/setupChecklist";
import { useProgressQuery } from "../../hooks/queries/useProgress";
import { cn } from "../../lib/cn";
import { shelfPath } from "../../lib/profilePaths";
import Popup from "../ui/Popup";
import Button from "../ui/Button";
import TokenAmount from "../progress/TokenAmount";
import XpBar from "../progress/XpBar";
import { ProgressRing, SetupSteps } from "./SetupSteps";

interface MoreSheetProps {
    user: MyProfile | null;
    /** Signed in, though the profile hasn't loaded or couldn't. */
    awaitingProfile?: boolean;
    /** Steps left in setting up the profile; null once there are none. */
    setup: SetupStep[] | null;
    onClose: () => void;
    /** Shares your invite. The sheet it opens outlives this one. */
    onInvite: () => void;
    /** Opens the feedback box, which outlives this too. */
    onFeedback: () => void;
    onSignIn: () => void;
    onSignUp: () => void;
    onSignOut: () => void;
}

const ROW =
    "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-left text-body-sm text-content-secondary transition-colors hover:bg-surface-hover hover:text-content";

/* Word left, icon at the far edge, as the old menu had them: the icon across
   the row keeps a short one from reading as empty. */
const ACCOUNT_ROW = cn(ROW, "justify-between gap-4");

/** Everything the bar has no tab for: what the menu and the account menu
 *  held, less the destinations the bar now carries. */
const MoreSheet = ({
    user,
    awaitingProfile = false,
    setup,
    onClose,
    onInvite,
    onFeedback,
    onSignIn,
    onSignUp,
    onSignOut,
}: MoreSheetProps) => {
    const { theme, toggleTheme } = useTheme();
    const titleId = useId();
    const done = setup?.filter((step) => step.done).length ?? 0;
    const [stepsOpen, setStepsOpen] = useState(false);
    const { data: progress } = useProgressQuery(!!user);

    const logOut = (
        <button
            type="button"
            onClick={() => {
                onClose();
                onSignOut();
            }}
            className={cn(
                ACCOUNT_ROW,
                "text-danger hover:bg-danger-subtle hover:text-danger"
            )}
        >
            Log out
            <LogOut size={16} aria-hidden />
        </button>
    );

    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            width="w-full sm:max-w-md"
            title="More"
            footer={
                !user &&
                !awaitingProfile && (
                    <div className="flex flex-col gap-2.5">
                        <Button
                            size="touch"
                            onClick={() => {
                                onClose();
                                onSignUp();
                            }}
                        >
                            Join PlayRates
                        </Button>
                        <Button
                            variant="secondary"
                            size="touch"
                            onClick={() => {
                                onClose();
                                onSignIn();
                            }}
                        >
                            Log in
                        </Button>
                    </div>
                )
            }
        >
            {/* The account menu's level row, so a phone sees it too. */}
            {user && progress && (
                <Link
                    to="/progress"
                    onClick={onClose}
                    className="mt-4 block rounded-md border border-subtle bg-surface-sunken/50 px-3 py-2.5 transition-colors first:mt-0 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-brand"
                >
                    <span className="flex items-center justify-between gap-2">
                        <span className="text-body-sm font-semibold text-content">
                            Level {progress.level.level}
                        </span>
                        <TokenAmount
                            amount={progress.tokens}
                            className="text-label"
                        />
                    </span>
                    <XpBar
                        level={progress.level}
                        labelled={false}
                        size="sm"
                        className="mt-2"
                    />
                </Link>
            )}

            {setup && (
                <section className="mt-4 rounded-md border border-subtle bg-surface-sunken/50 p-1 first:mt-0">
                    {/* One row until asked: the steps opened by default
                        pushed Log out below the sheet's fold. */}
                    <button
                        type="button"
                        aria-expanded={stepsOpen}
                        onClick={() => setStepsOpen((open) => !open)}
                        className={cn(ROW, "text-content")}
                    >
                        <ListChecks
                            size={16}
                            aria-hidden
                            className="shrink-0 text-brand-text"
                        />
                        <span className="min-w-0 flex-1">Get started</span>
                        <span className="font-mono text-label text-content-muted">
                            {done}/{setup.length}
                        </span>
                        <ProgressRing share={done / setup.length} />
                        <ChevronDown
                            size={16}
                            aria-hidden
                            className={cn(
                                "shrink-0 text-content-muted transition-transform",
                                stepsOpen && "rotate-180"
                            )}
                        />
                    </button>
                    {stepsOpen && (
                        <div className="px-1 pb-1">
                            <SetupSteps
                                steps={setup}
                                done={done}
                                onNavigate={onClose}
                            />
                        </div>
                    )}
                </section>
            )}

            {user && (
                <section className="mt-4 first:mt-0">
                    <p className="px-3 pb-1 text-label text-content-muted">
                        Your shelves
                    </p>
                    {/* Two by two: four rows of their own pushed the account
                        rows down past a small phone's sheet. */}
                    <div className="grid grid-cols-2 gap-1">
                        {GAME_STATUSES.map((status) => {
                            const {
                                label,
                                icon: Icon,
                                markTone,
                            } = STATUS_PRESENTATION[status];
                            return (
                                <Link
                                    key={status}
                                    to={shelfPath(user.username, status)}
                                    onClick={onClose}
                                    className={cn(ROW, "text-content")}
                                >
                                    <Icon
                                        size={16}
                                        aria-hidden
                                        className={cn("shrink-0", markTone)}
                                    />
                                    {label}
                                </Link>
                            );
                        })}
                    </div>
                </section>
            )}

            {user && (
                <div className="mt-3 border-t border-subtle pt-3 first:mt-0">
                    <Link to="/shop" onClick={onClose} className={ACCOUNT_ROW}>
                        Shop
                        <Store size={16} aria-hidden />
                    </Link>
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onInvite();
                        }}
                        className={ACCOUNT_ROW}
                    >
                        Invite friends
                        <UserPlus size={16} aria-hidden />
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onFeedback();
                        }}
                        className={ACCOUNT_ROW}
                    >
                        Send feedback
                        <MessageSquareHeart size={16} aria-hidden />
                    </button>
                    {user.isAdmin && (
                        <Link
                            to="/admin"
                            onClick={onClose}
                            className={ACCOUNT_ROW}
                        >
                            Admin
                            <Shield size={16} aria-hidden />
                        </Link>
                    )}
                </div>
            )}

            {/* The account's own settings, apart at the foot, where a long
                list made them hard to find. */}
            {user && (
                <div className="mt-3 border-t border-subtle pt-3">
                    <Link
                        to="/settings"
                        onClick={onClose}
                        className={ACCOUNT_ROW}
                    >
                        Settings
                        <Settings size={16} aria-hidden />
                    </Link>
                    {/* Stays open, so the change is seen to have taken.
                        Only signed in: signed out, the site is always
                        dark. */}
                    <button
                        type="button"
                        onClick={toggleTheme}
                        className={ACCOUNT_ROW}
                    >
                        {theme === "dark" ? "Day mode" : "Night mode"}
                        {theme === "dark" ? (
                            <Sun
                                size={16}
                                aria-hidden
                                className="animate-swap-in"
                            />
                        ) : (
                            <Moon
                                size={16}
                                aria-hidden
                                className="animate-swap-in"
                            />
                        )}
                    </button>
                    {logOut}
                </div>
            )}

            {!user && awaitingProfile && logOut}
        </Popup>
    );
};

export default MoreSheet;
