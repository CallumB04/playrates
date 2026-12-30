import { useEffect, useState } from "react";
import type { Wrapped } from "@playrates/shared";
import { fetchWrappedPicture, wrappedImageUrl } from "../api/endpoints/wrapped";

interface WrappedPicture {
    /** Undefined while an admin's is on its way. */
    url: string | undefined;
    blob?: Blob;
}

/**
 * The picture to share, fetched as the story opens: drawn on demand, it
 * took seconds to arrive when asked for at the end. An owner's or an admin's
 * is asked for with their sign-in, since one not shared is the owner's
 * alone, and before the year is published only an admin gets one.
 */
export const useWrappedPicture = (
    wrapped: Wrapped,
    isPublic: boolean,
    signedAs: boolean
): WrappedPicture => {
    const { username, year } = wrapped;
    const plain = wrappedImageUrl(wrapped, "story");
    const [mine, setMine] = useState<({ of: string } & WrappedPicture) | null>(
        null
    );

    useEffect(() => {
        if (!isPublic) return;
        if (!signedAs) {
            new Image().src = plain;
            return;
        }
        const leaving = new AbortController();
        let made: string | undefined;
        fetchWrappedPicture({ username, year }, leaving.signal).then(
            (blob) => {
                if (leaving.signal.aborted) return;
                made = URL.createObjectURL(blob);
                setMine({ of: plain, url: made, blob });
            },
            () => {
                // The plain address fails too, and the sheet says so.
                if (!leaving.signal.aborted) setMine({ of: plain, url: plain });
            }
        );
        return () => {
            leaving.abort();
            if (made) URL.revokeObjectURL(made);
        };
    }, [username, year, plain, isPublic, signedAs]);

    if (!isPublic || !signedAs) return { url: plain };
    return mine?.of === plain
        ? { url: mine.url, blob: mine.blob }
        : { url: undefined };
};
