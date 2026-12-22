import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { readAuthLinkResult } from "../../lib/authLinks";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { owesWelcome } from "./owesWelcome";
import { welcomeHoldsOff } from "./welcomeHoldsOff";
import { isOnboardedLocally, keepOnboarded } from "./onboardedLocally";
import { useMarkOnboarded } from "../../hooks/queries/useProfiles";

// Seen once per account, so never part of the page anyone else loads.
const WelcomeFlow = lazy(() => import("./welcome/WelcomeFlow"));

/**
 * Shows the welcome to an account that has never been through it: a new
 * one's first sign-in, whether straight after signing up, after the
 * confirmation email or back from Google. Not over the join pages, which
 * say their own welcome first.
 */
const WelcomeGate = () => {
    const { user } = useAuth();
    const { mode } = useAccountForm();
    const { pathname, search, hash } = useLocation();
    /* Open once it's owed, and kept open until it's closed: the end of
       it marks it seen, which would otherwise take it away from the very
       step that says they're done. */
    const [state, setState] = useState<"waiting" | "open" | "closed">(
        "waiting"
    );
    const { mutateAsync: sendOnboarded } = useMarkOnboarded();
    const finishedHere =
        !!user && user.onboardedAt === null && isOnboardedLocally(user.id);
    // Finished on this device, but the save never landed: it tries again.
    useEffect(() => {
        if (finishedHere) keepOnboarded(user.id, () => sendOnboarded());
    }, [finishedHere, user?.id, sendOnboarded]);

    const owed =
        !!user &&
        !finishedHere &&
        owesWelcome(user, mode !== null) &&
        !welcomeHoldsOff(pathname) &&
        // A link still on its way to the join pages is about to leave.
        readAuthLinkResult(search, hash) === null;
    if (state === "waiting" && owed) setState("open");
    if (state !== "open" || !user) return null;

    return (
        <Suspense fallback={null}>
            <WelcomeFlow onClose={() => setState("closed")} />
        </Suspense>
    );
};

export default WelcomeGate;
