import type { MyProfile, ProfileVisibility } from "@playrates/shared";

/** A profile this browser kept from before the choice was three ways has
 *  only the one switch to go by. */
export const onlineVisibilityOf = (
    user: Pick<MyProfile, "onlineVisibility" | "hideOnline">
): ProfileVisibility =>
    user.onlineVisibility ?? (user.hideOnline ? "private" : "everyone");
