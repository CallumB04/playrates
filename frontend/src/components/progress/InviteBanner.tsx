import { lazy, Suspense, useState, type ComponentType } from "react";
import type { InviteCardProps } from "./InviteCard";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { fetchReferralInvite } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import { useAccountForm } from "../../contexts/AccountFormContext";
import { pendingReferral } from "../../lib/referral";

// Its own download: this is on every page, but few people ever have an
// invite. One that fails shows nothing, as it's outside the page's boundary.
const InviteCard = lazy<ComponentType<InviteCardProps>>(() =>
    import("./InviteCard").catch(() => ({ default: () => null }))
);

const DISMISSED = "pr_invite_banner_closed";

/**
 * For someone who arrived on a friend's invite and has no account yet: who
 * asked them, and what joining is worth to both. Read from the address
 * as well as storage, since the invite is only stored once the page has
 * drawn.
 */
const InviteBanner = () => {
    const { user, isLoading } = useAuth();
    const { openSignup } = useAccountForm();
    const { search } = useLocation();
    const [closed, setClosed] = useState(() => {
        try {
            return sessionStorage.getItem(DISMISSED) === "1";
        } catch {
            return false;
        }
    });
    const ref = new URLSearchParams(search).get("ref") ?? pendingReferral();
    const show = !user && !isLoading && !closed && !!ref;
    const { data: invite } = useQuery({
        queryKey: ["referrals", ref],
        queryFn: () => fetchReferralInvite(ref!),
        enabled: show,
        staleTime: Infinity,
        retry: false,
    });

    if (!show || !invite) return null;

    const close = () => {
        setClosed(true);
        try {
            sessionStorage.setItem(DISMISSED, "1");
        } catch {
            // Closed for this page view only, then.
        }
    };

    return (
        <Suspense fallback={null}>
            <InviteCard invite={invite} onJoin={openSignup} onClose={close} />
        </Suspense>
    );
};

export default InviteBanner;
