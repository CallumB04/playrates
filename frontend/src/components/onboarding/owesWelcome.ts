import type { MyProfile } from "@playrates/shared";

/**
 * Whether this account still has the welcome to go through: signed in, never
 * finished it or never chose a username, and not in the middle of the signup
 * or login sheet, which closes by itself first.
 */
export const owesWelcome = (
    user: Pick<MyProfile, "onboardedAt" | "usernameChosenAt"> | null,
    accountFormOpen: boolean
): boolean =>
    !!user &&
    (user.onboardedAt === null || user.usernameChosenAt === null) &&
    !accountFormOpen;
