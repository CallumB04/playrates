import { WifiOff } from "lucide-react";
import { useOnline } from "../../hooks/useOnline";

/**
 * While the device is offline: that it is, that what's shown is what was
 * saved on it, and why nothing can be changed. Held under the header, so
 * it's in view whatever is tapped, and gone by itself when the connection
 * comes back.
 */
const OfflineBanner = () => {
    const online = useOnline();
    if (online) return null;
    return (
        <div
            role="status"
            className="sticky top-navbar z-30 border-b border-warning-border bg-warning-subtle"
        >
            <p className="mx-auto flex w-full max-w-[1240px] items-start gap-2.5 px-5 py-2.5 text-body-sm text-content sm:items-center sm:px-8 lg:px-12">
                <WifiOff
                    size={16}
                    aria-hidden
                    className="mt-0.5 shrink-0 text-warning-content sm:mt-0"
                />
                <span>
                    <strong className="font-semibold">You’re offline.</strong>{" "}
                    You’re seeing what’s saved on this device. Logging, rating
                    and other changes are off until you’re back online.
                </span>
            </p>
        </div>
    );
};

export default OfflineBanner;
