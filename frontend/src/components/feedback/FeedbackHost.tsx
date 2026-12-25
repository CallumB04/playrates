import { lazy, Suspense } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { closeFeedback, useFeedbackBox } from "../../lib/feedbackBox";

// Opened now and then, so never part of the page everyone loads.
const FeedbackPopup = lazy(() => import("./FeedbackPopup"));

/** Wherever the feedback box is asked for, it opens here, so it outlives
 *  the menu that asked. */
const FeedbackHost = () => {
    const page = useFeedbackBox();
    const { user } = useAuth();
    if (page === null || !user) return null;
    return (
        <Suspense fallback={null}>
            <FeedbackPopup page={page} onClose={closeFeedback} />
        </Suspense>
    );
};

export default FeedbackHost;
