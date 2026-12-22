import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { readsNoAccount } from "../../lib/readsNoAccount";
import LoadFailed from "../ui/LoadFailed";
import PageShell from "./PageShell";

/** The page, or one retry in its place when a signed-in member's own profile
 *  didn't load: without it every page would draw itself signed out. */
const AccountGate = ({
    bare,
    children,
}: {
    /** The page has no shell round it, so the retry brings its own. */
    bare: boolean;
    children: ReactNode;
}) => {
    const { profileFailure } = useAuth();
    const { pathname } = useLocation();
    if (!profileFailure || readsNoAccount(pathname)) return children;

    const retry = (
        <LoadFailed
            title="Your profile didn’t load"
            onRetry={profileFailure.retry}
            retrying={profileFailure.retrying}
        />
    );
    return bare ? <PageShell>{retry}</PageShell> : retry;
};

export default AccountGate;
