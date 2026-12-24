import { lazy, Suspense, useState } from "react";
import { useLocation } from "react-router-dom";

const LazyFeedbackPopup = lazy(() => import("./FeedbackPopup"));

/** The feedback box, held by whatever opens it so it outlives a menu
 *  closing. It keeps the page it was opened on. */
export const useFeedbackPopup = () => {
    const { pathname } = useLocation();
    const [page, setPage] = useState<string | null>(null);
    return {
        // The API takes 200 characters; nothing here is near it.
        open: () => setPage(pathname.slice(0, 200)),
        popup: page !== null && (
            <Suspense fallback={null}>
                <LazyFeedbackPopup page={page} onClose={() => setPage(null)} />
            </Suspense>
        ),
    };
};
