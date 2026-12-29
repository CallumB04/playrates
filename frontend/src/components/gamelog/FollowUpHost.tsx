import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchUserFavourites } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import {
    useNotificationState,
    useNotify,
} from "../../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import { useSetFavourites } from "../../hooks/queries/useFavourites";
import { useNoDialogOpen } from "../../hooks/useNoDialogOpen";
import { recordUse } from "../../lib/featureUse";
import { shortTitle } from "../../lib/shortTitle";
import {
    clearFollowUp,
    useWaitingFollowUp,
    type FollowUpOffer,
} from "../../lib/followUp";
import { useLogFlow } from "./useLogFlow";

const PickNextPopup = lazy(() => import("../pickNext/PickNextPopup"));

/** Long enough for the XP a save earned to have joined its toast, or a
 *  level to have opened its popup. */
export const QUIET_MS = 1200;

/**
 * The one offer that can follow a save: a game they loved for their
 * favourites, or for one they're done with, its review, a friend's review of
 * it or the picker for the next. It waits for the save's
 * own toast to go and for no popup to be open, so it's never one thing on
 * top of another. Its X is the no, and the server has already noted that it
 * was made, so it doesn't come back.
 */
const FollowUpHost = () => {
    const offer = useWaitingFollowUp();
    const { user } = useAuth();
    const { toasts } = useNotificationState();
    const notify = useNotify();
    const flow = useLogFlow();
    const navigate = useNavigate();
    const favourites = useSetFavourites();
    const clear = useNoDialogOpen(!!offer);
    const [picking, setPicking] = useState(false);
    const quiet = !!offer && clear && toasts.length === 0;

    const addFavourite = async ({ game }: FollowUpOffer) => {
        if (!user) return;
        try {
            const now = await fetchUserFavourites(user.username);
            await favourites.mutateAsync([...now.map((g) => g.id), game.id]);
            notify(
                `${shortTitle(game.title)} is in your favourites`,
                "success"
            );
        } catch {
            notify(
                `Couldn’t add ${shortTitle(game.title)} to your favourites`,
                "error"
            );
        }
    };

    const wordsFor = (offer: FollowUpOffer) => {
        const { kind, game } = offer;
        const title = shortTitle(game.title);
        switch (kind) {
            case "favourite":
                return {
                    ask: `Add ${title} to your favourites?`,
                    label: "Add",
                    onClick: () => void addFavourite(offer),
                };
            case "review":
                return {
                    ask: `What did you think of ${title}?`,
                    label: "Write a review",
                    onClick: () => flow.review(game.id),
                };
            case "friend":
                return {
                    ask: `${offer.friend?.username ?? "A friend"} reviewed ${title} too`,
                    label: "Read it",
                    onClick: () =>
                        navigate(
                            `/game/${game.id}${offer.friend ? `#review-${offer.friend.reviewId}` : ""}`
                        ),
                };
            case "next":
                return {
                    ask: "What’s next?",
                    label: "Pick a game",
                    onClick: () => {
                        setPicking(true);
                        recordUse({ feature: "pick" });
                    },
                };
        }
    };

    useEffect(() => {
        if (!quiet || !offer) return;
        const timer = setTimeout(() => {
            clearFollowUp();
            const { ask, label, onClick } = wordsFor(offer);
            notify(ask, "info", undefined, {
                label,
                dwell: OFFER_DWELL_MS,
                onClick,
            });
        }, QUIET_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the offer is made once, with whatever these are then
    }, [quiet, offer]);

    return (
        <Suspense fallback={null}>
            {picking && <PickNextPopup onClose={() => setPicking(false)} />}
        </Suspense>
    );
};

export default FollowUpHost;
