import { Suspense, useState } from "react";
import type { ProfileVisibility } from "@playrates/shared";
import { LazyInviteSheet } from "./lazyInviteSheet";

/** Your invite, and the sheet that sends it. For whoever's signed in,
 *  given rather than looked up, for the menus that are handed their user. */
export const useInviteFor = (
    user:
        | { username: string; profileVisibility?: ProfileVisibility }
        | null
        | undefined
) => {
    const [sharing, setSharing] = useState(false);
    const username = user?.username;
    const sheet =
        sharing && username ? (
            <Suspense fallback={null}>
                <LazyInviteSheet
                    username={username}
                    publicProfile={user.profileVisibility === "everyone"}
                    onClose={() => setSharing(false)}
                />
            </Suspense>
        ) : null;
    return { ready: !!username, open: () => setSharing(true), sheet };
};
