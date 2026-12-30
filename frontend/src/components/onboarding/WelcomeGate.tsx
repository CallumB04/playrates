import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { readAuthLinkResult } from "../../lib/authLinks";
import { rememberJoinedFrom } from "../../lib/joinedFrom";
import { sendChoices } from "../../lib/welcomeChoices";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { useMarkOnboarded } from "../../hooks/queries/useProfiles";
import { owesWelcome } from "./owesWelcome";
import { welcomeHoldsOff } from "./welcomeHoldsOff";
import { isOnboardedLocally, keepOnboarded } from "./onboardedLocally";

/**
 * Takes an account that has never been through the welcome to it, from
 * wherever it lands: straight after signing up, after the confirmation email
 * or back from Google. The page they were after is kept for the end of it.
 */
const WelcomeGate = () => {
    const { user } = useAuth();
    const { mode } = useAccountForm();
    const { pathname, search, hash } = useLocation();
    const client = useQueryClient();
    const { mutateAsync: sendOnboarded } = useMarkOnboarded();
    const id = user?.id;
    const finishedHere =
        !!user && user.onboardedAt === null && isOnboardedLocally(user.id);

    // Finished on this device, but a save never landed: it tries again.
    useEffect(() => {
        if (id && finishedHere) keepOnboarded(id, () => sendOnboarded());
    }, [finishedHere, id, sendOnboarded]);
    const settled = finishedHere || !!user?.onboardedAt;
    useEffect(() => {
        if (!id || !settled) return;
        sendChoices(id, () => {
            void client.invalidateQueries({ queryKey: ["profiles"] });
        });
    }, [id, settled, client]);

    const owed =
        !!user &&
        !finishedHere &&
        owesWelcome(user, mode !== null) &&
        !welcomeHoldsOff(pathname) &&
        // A link still being read is about to leave by itself.
        readAuthLinkResult(search, hash) === null;

    useEffect(() => {
        if (owed) rememberJoinedFrom(pathname + search);
    }, [owed, pathname, search]);

    return owed ? <Navigate to="/welcome" replace /> : null;
};

export default WelcomeGate;
