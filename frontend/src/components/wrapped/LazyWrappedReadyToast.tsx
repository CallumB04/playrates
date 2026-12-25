import { lazy, Suspense } from "react";
import { useAuth } from "../../contexts/AuthContext";

const WrappedReadyToast = lazy(() => import("./WrappedReadyToast"));

/** Loaded for members, in the two months a Wrapped is ever offered. The
 *  exact days are asked inside: that helper brings every schema with it,
 *  25 KB the first page doesn't need. */
const LazyWrappedReadyToast = () => {
    const { user } = useAuth();
    const month = new Date().getUTCMonth();
    return !user || (month !== 11 && month !== 0) ? null : (
        <Suspense fallback={null}>
            <WrappedReadyToast key={user.id} username={user.username} />
        </Suspense>
    );
};

export default LazyWrappedReadyToast;
