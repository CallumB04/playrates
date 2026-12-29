import { lazy, Suspense } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useWelcomeOpen } from "../../lib/welcomeOpen";

const InviteToast = lazy(() => import("./InviteToast"));

/** For members, and never over the welcome. */
const LazyInviteToast = () => {
    const { user } = useAuth();
    const welcoming = useWelcomeOpen();
    return !user || welcoming ? null : (
        <Suspense fallback={null}>
            <InviteToast key={user.id} />
        </Suspense>
    );
};

export default LazyInviteToast;
