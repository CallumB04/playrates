import type { Onboarding, UpdateOnboardingInput } from "@playrates/shared";
import { saveOnboarding } from "../../../api/endpoints/onboarding";
import { retryUntilSaved } from "../../../lib/retryUntilSaved";

/* The answer and the step, kept on this device the moment they change and
   sent until they land: the admin figures and the next device both go by
   them, and a bad connection mustn't send anyone round again. */

const key = (userId: string) => `pr_onboarding:${userId}`;

/** Where they'd got to by this device, kept after it's sent: what a
 *  reload goes by when the account can't be asked. */
const knownKey = (userId: string) => `${key(userId)}:known`;

const read = (userId: string): UpdateOnboardingInput | null => {
    try {
        return JSON.parse(localStorage.getItem(key(userId)) ?? "null");
    } catch {
        return null;
    }
};

const write = (userId: string, unsaved: UpdateOnboardingInput | null) => {
    try {
        if (unsaved) localStorage.setItem(key(userId), JSON.stringify(unsaved));
        else localStorage.removeItem(key(userId));
    } catch {
        // Private browsing: the copy in memory still goes.
    }
};

const waiting = new Map<string, UpdateOnboardingInput>();

const sendAll = async (userId: string): Promise<void> => {
    let sending = waiting.get(userId);
    while (sending) {
        await saveOnboarding(sending);
        // Changed while it was on its way: that goes too.
        const now = waiting.get(userId);
        if (now === sending) {
            waiting.delete(userId);
            write(userId, null);
            return;
        }
        sending = now;
    }
};

export const knownHere = (userId: string): Onboarding => {
    const nothing: Onboarding = { aim: null, step: "question", genres: [] };
    try {
        const known = localStorage.getItem(knownKey(userId));
        return { ...nothing, ...JSON.parse(known ?? "{}") };
    } catch {
        return nothing;
    }
};

export const keepJourney = (
    userId: string,
    change: UpdateOnboardingInput
): void => {
    const unsaved = { ...(waiting.get(userId) ?? read(userId)), ...change };
    waiting.set(userId, unsaved);
    write(userId, unsaved);
    try {
        localStorage.setItem(
            knownKey(userId),
            JSON.stringify({ ...knownHere(userId), ...change })
        );
    } catch {
        // Private browsing: this tab's own history still has the step.
    }
    retryUntilSaved(key(userId), () => sendAll(userId));
};

/** What the account says, with anything not sent yet on top. */
export const withUnsaved = (userId: string, saved: Onboarding): Onboarding => {
    const { aim, step, genres } = waiting.get(userId) ?? read(userId) ?? {};
    return {
        aim: aim ?? saved.aim,
        step: step ?? saved.step,
        genres: genres ?? saved.genres,
    };
};

/** Sends what an earlier visit couldn't. */
export const sendUnsaved = (userId: string): void => {
    if (read(userId)) keepJourney(userId, {});
};

/** For tests: one still being sent would be on top of the next one's. */
export const resetUnsaved = () => waiting.clear();
