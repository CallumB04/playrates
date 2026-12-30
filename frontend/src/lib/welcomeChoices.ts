import type { UpdateProfileInput } from "@playrates/shared";
import { updateMyProfile } from "../api/endpoints/profiles";
import { chooseOnboardingBackground } from "../api/endpoints/onboarding";
import { isFinal, retryUntilSaved } from "./retryUntilSaved";

/* What someone chose for their profile at the end of the welcome. Kept on
   the device until it's saved, so finishing on a train loses nothing: until
   it lands, the profile stays at Friends. */

export interface WelcomeChoices {
    background?: { gameId: number; url: string };
    profile?: UpdateProfileInput;
}

const key = (userId: string) => `pr_welcome_choices:${userId}`;

export const readChoices = (userId: string): WelcomeChoices => {
    try {
        return JSON.parse(localStorage.getItem(key(userId)) ?? "{}") ?? {};
    } catch {
        return {};
    }
};

const write = (userId: string, choices: WelcomeChoices) => {
    try {
        if (choices.background || choices.profile)
            localStorage.setItem(key(userId), JSON.stringify(choices));
        else localStorage.removeItem(key(userId));
    } catch {
        // Private browsing: what's in memory is still sent.
    }
};

export const keepChoices = (userId: string, choices: WelcomeChoices) =>
    write(userId, { ...readChoices(userId), ...choices });

/** Sends both, and tries again until they're in. `onSaved` once each. */
export const sendChoices = (
    userId: string,
    onSaved: () => void,
    { background, profile }: WelcomeChoices = readChoices(userId)
): void => {
    const drop = (part: keyof WelcomeChoices) =>
        write(userId, { ...readChoices(userId), [part]: undefined });
    const send = (part: keyof WelcomeChoices, save: () => Promise<unknown>) =>
        retryUntilSaved(`${key(userId)}:${part}`, async () => {
            try {
                await save();
            } catch (error) {
                // Refused for good: asked again on every visit otherwise.
                if (isFinal(error)) drop(part);
                throw error;
            }
            drop(part);
            onSaved();
        });
    if (profile) send("profile", () => updateMyProfile(profile));
    if (background) {
        send("background", () => chooseOnboardingBackground(background));
    }
};
