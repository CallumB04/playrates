import type { ChangeEvent } from "react";

/** Asks the password managers that listen to leave a field alone: a new
 *  username is nothing they have saved. */
export const NOT_A_LOGIN = {
    autoComplete: "off",
    "data-1p-ignore": true,
    "data-bwignore": true,
    "data-lpignore": "true",
} as const;

/**
 * Whether a browser or password manager put an email in the username box by
 * itself, taking it for a log-in; `autocomplete="off"` doesn't stop them.
 * Typing and pasting say what they are, and are left to the field's error.
 */
export const isFilledEmail = ({
    target,
    nativeEvent,
}: ChangeEvent<HTMLInputElement>): boolean => {
    const { inputType } = nativeEvent as InputEvent;
    return (
        target.value.includes("@") &&
        (!inputType || inputType === "insertReplacementText")
    );
};
