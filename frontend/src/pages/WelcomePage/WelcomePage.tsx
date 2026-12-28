import { useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ONBOARDING_AIMS, type OnboardingAim } from "@playrates/shared";
import { isOnboardedLocally } from "../../components/onboarding/onboardedLocally";
import { useAuth } from "../../contexts/AuthContext";
import { usePageMeta } from "../../hooks/usePageMeta";
import { joinedFrom } from "../../lib/joinedFrom";
import { profilePath } from "../../lib/profilePaths";
import UsernameStep from "./steps/UsernameStep";
import Welcome from "./Welcome";

const aimFrom = (value: string): OnboardingAim | "" =>
    ONBOARDING_AIMS.find((aim) => aim === value) ?? "";

/**
 * Where every new account goes first, full screen: a username for whoever
 * came from Google or Discord, then the welcome. An admin can walk through
 * it with ?preview=, which saves nothing.
 */
const WelcomePage = () => {
    usePageMeta({ title: "Welcome", noindex: true });
    const { user, isLoading, signOut } = useAuth();
    const navigate = useNavigate();
    const leaving = useRef(false);
    const logOut = () => {
        leaving.current = true;
        void signOut();
    };
    const [params] = useSearchParams();
    const asked = params.get("preview");
    const preview = user?.isAdmin && asked !== null ? aimFrom(asked) : null;

    /* Decided as they arrive: reaching the end marks them welcomed, which
       would otherwise take the last screen away from them. */
    const [welcoming, setWelcoming] = useState<string | null>(null);
    const owed =
        !!user && user.onboardedAt === null && !isOnboardedLocally(user.id);
    if (user && owed && welcoming !== user.id) setWelcoming(user.id);

    if (isLoading) return <div className="h-dvh bg-surface" />;
    if (!user) {
        return <Navigate to={leaving.current ? "/" : "/login"} replace />;
    }
    if (preview !== null) {
        return (
            <Welcome
                user={user}
                preview={preview}
                leave={() => navigate("/admin/design", { replace: true })}
            />
        );
    }
    if (user.usernameChosenAt === null) {
        return <UsernameStep onLogOut={logOut} />;
    }
    if (!owed && welcoming !== user.id) {
        return (
            <Navigate to={joinedFrom() ?? profilePath(user.username)} replace />
        );
    }
    return <Welcome user={user} preview={null} leave={logOut} />;
};

export default WelcomePage;
