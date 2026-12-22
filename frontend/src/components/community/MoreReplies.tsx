import { useEffect, useEffectEvent, useRef } from "react";
import Button from "../ui/Button";

interface MoreRepliesProps {
    label: string;
    loading: boolean;
    failed: boolean;
    onPress: () => void;
    /** Loads by itself as the reader nears it. The button is there too, for
     *  a keyboard, a screen reader and when loading fails. */
    onReach?: () => void;
    /** Where the next load starts: it changes with every one. */
    from?: number | null;
}

const MoreReplies = ({
    label,
    loading,
    failed,
    onPress,
    onReach,
    from,
}: MoreRepliesProps) => {
    const ref = useRef<HTMLDivElement>(null);
    const reached = useEffectEvent(() => onReach?.());
    // A failure waits for a press, or it would ask again without end.
    const watching = !!onReach && !loading && !failed;

    // Watched afresh after each load, so one that adds nothing to see
    // (everyone in it blocked) goes straight on to the next. By where it
    // starts too: a quick load can finish without ever being drawn as one.
    useEffect(() => {
        if (!watching || !ref.current) return;
        if (typeof IntersectionObserver === "undefined") return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry?.isIntersecting) reached();
            },
            { rootMargin: "800px 0px" }
        );
        observer.observe(ref.current);
        return () => observer.disconnect();
    }, [watching, from]);

    return (
        <div ref={ref} className="flex flex-col items-center gap-2 p-3">
            {failed && (
                <p role="alert" className="text-body-sm text-content-secondary">
                    Those replies didn’t load
                </p>
            )}
            <Button
                variant="ghost"
                onClick={onPress}
                aria-disabled={loading}
                className="min-h-11 w-full sm:w-auto"
            >
                {loading ? "Loading…" : failed ? "Try again" : label}
            </Button>
        </div>
    );
};

export default MoreReplies;
