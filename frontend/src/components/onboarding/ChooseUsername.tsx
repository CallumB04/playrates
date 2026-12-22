import { lazy, Suspense } from "react";
import { useAuth } from "../../contexts/AuthContext";

// Only a Google or Discord signup that hasn't picked a name ever sees it, so
// it stays out of everyone else's first load.
const ChooseUsernamePopup = lazy(() => import("./ChooseUsernamePopup"));

/**
 * A Google or Discord signup arrives on a generated name and without the
 * signup form's agreement, so it gets both here before anything else. There
 * is no closing it: the way out is a name, or signing out.
 *
 * The field starts empty on purpose. A name lifted from the provider account
 * is not one anybody chose here.
 */
const ChooseUsername = () => {
    const { user } = useAuth();
    if (!user || user.usernameChosenAt !== null) return null;
    return (
        <Suspense fallback={null}>
            <ChooseUsernamePopup />
        </Suspense>
    );
};

export default ChooseUsername;
