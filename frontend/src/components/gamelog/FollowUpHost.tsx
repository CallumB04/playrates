import { useEffect } from "react";
import { fetchUserFavourites } from "../../api";
import { useAuth } from "../../contexts/AuthContext";
import {
    useNotificationState,
    useNotify,
} from "../../contexts/NotificationContext";
import { OFFER_DWELL_MS } from "../../contexts/notificationQueue";
import { useSetFavourites } from "../../hooks/queries/useFavourites";
import { useNoDialogOpen } from "../../hooks/useNoDialogOpen";
import {
    clearFollowUp,
    useWaitingFollowUp,
    type FollowUpOffer,
} from "../../lib/followUp";
import { useLogFlow } from "./useLogFlow";

/** Long enough for the XP a save earned to have joined its toast, or a
 *  level to have opened its popup. */
export const QUIET_MS = 1200;

/**
 * The one offer that can follow a save: a game they loved for their
 * favourites, or a review of one they've finished. It waits for the save's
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
    const favourites = useSetFavourites();
    const clear = useNoDialogOpen(!!offer);
    const quiet = !!offer && clear && toasts.length === 0;

    const addFavourite = async ({ game }: FollowUpOffer) => {
        if (!user) return;
        try {
            const now = await fetchUserFavourites(user.username);
            await favourites.mutateAsync([...now.map((g) => g.id), game.id]);
            notify(`${game.title} is in your favourites`, "success");
        } catch {
            notify(`Couldn’t add ${game.title} to your favourites`, "error");
        }
    };

    useEffect(() => {
        if (!quiet || !offer) return;
        const timer = setTimeout(() => {
            clearFollowUp();
            const { kind, game } = offer;
            notify(
                kind === "favourite"
                    ? `Add ${game.title} to your favourites?`
                    : `What did you think of ${game.title}?`,
                "info",
                undefined,
                {
                    label: kind === "favourite" ? "Add" : "Write a review",
                    dwell: OFFER_DWELL_MS,
                    onClick: () =>
                        kind === "favourite"
                            ? void addFavourite(offer)
                            : flow.review(game.id),
                }
            );
        }, QUIET_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the offer is made once, with whatever these are then
    }, [quiet, offer]);

    return null;
};

export default FollowUpHost;
