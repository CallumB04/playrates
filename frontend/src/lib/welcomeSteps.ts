import type { WelcomeAction, WelcomeStep } from "@playrates/shared";
import { sendWelcomeStep } from "../api/endpoints/welcome";

let last: Promise<unknown> = Promise.resolve();

/**
 * Notes a step of the welcome, and what was pressed, so we can see where
 * new members stop. One at a time, so they're kept in the order they
 * happened, and quietly: it must never get in the way of the welcome.
 */
export const recordWelcome = (step: WelcomeStep, action: WelcomeAction) => {
    last = last.then(() => sendWelcomeStep({ step, action }).catch(() => {}));
};
