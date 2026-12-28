import type { WelcomeEvent } from "@playrates/shared";
import { sendWelcomeStep } from "../api/endpoints/welcome";
import { ApiError } from "../api/client";

/** Tries at one step before it's let go, so a lost one can't hold the rest
 *  up for good. */
const TRIES = 4;
const WAIT_MS = 3000;

let last: Promise<unknown> = Promise.resolve();

const send = async (event: WelcomeEvent, attempt = 1): Promise<void> => {
    try {
        await sendWelcomeStep(event);
    } catch (error) {
        const refused =
            error instanceof ApiError && !!error.status && error.status < 500;
        if (refused || attempt >= TRIES) return;
        await new Promise((resolve) => setTimeout(resolve, WAIT_MS * attempt));
        return send(event, attempt + 1);
    }
};

/**
 * Notes a step of the welcome, and what was pressed, so we can see where
 * new members stop. One at a time, so they're kept in the order they
 * happened, and quietly: it must never get in the way of the welcome.
 */
export const recordWelcome = (event: WelcomeEvent) => {
    last = last.then(() => send(event));
};
