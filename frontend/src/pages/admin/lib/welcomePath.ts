import type {
    AdminWelcomePath,
    JoinStep,
    WelcomeAction,
} from "@playrates/shared";

/** Each step on the way in, as the admin reads it. */
export const JOIN_STEP_LABELS: Record<JoinStep, string> = {
    joined: "Signed up",
    confirmed: "Confirmed their email",
    username: "Has a username",
    you: "Name and picture",
    privacy: "Privacy",
    games: "Games they’ve played",
    rate: "Ratings",
    tour: "How it works",
    done: "Finished",
};

/** Where someone who hasn't finished is now, for the list of people. */
export const JOIN_STEP_NOW: Record<Exclude<JoinStep, "done">, string> = {
    joined: "Email not confirmed",
    confirmed: "No username yet",
    username: "Welcome not opened",
    you: "Name and picture",
    privacy: "Privacy",
    games: "Picking games",
    rate: "Rating games",
    tour: "How it works",
};

export interface PathLine {
    at: string;
    text: string;
    tone?: "good" | "bad";
}

const PRESSED: Record<WelcomeAction, (step: string) => string> = {
    open: (step) => `Opened “${step}”`,
    next: () => "Pressed Continue",
    skip: () => "Pressed Skip",
    pass: () => "Moved on, with nothing to ask",
    import: () => "Left for the Steam import",
};

/** Google and Discord confirm an email, and signing up by email picks a
 *  username, in the same moment: not steps of their own. */
const SAME_MOMENT = 5_000;

/** Everything that happened, oldest first. */
export const pathLines = (path: AdminWelcomePath): PathLine[] => {
    const after = (at: string | null): at is string =>
        at !== null && Date.parse(at) - Date.parse(path.joinedAt) > SAME_MOMENT;
    const lines: PathLine[] = [{ at: path.joinedAt, text: "Signed up" }];
    if (after(path.confirmedAt))
        lines.push({ at: path.confirmedAt, text: "Confirmed their email" });
    if (after(path.usernameAt))
        lines.push({ at: path.usernameAt, text: "Picked a username" });
    for (const { step, action, at } of path.events)
        lines.push({ at, text: PRESSED[action](JOIN_STEP_LABELS[step]) });
    for (const { message, path: page, at } of path.errors)
        lines.push({
            at,
            text: `Hit an error on ${page}: ${message}`,
            tone: "bad",
        });
    if (path.finishedAt)
        lines.push({
            at: path.finishedAt,
            text: "Finished the welcome",
            tone: "good",
        });
    if (path.firstLogAt)
        lines.push({
            at: path.firstLogAt,
            text: "Logged their first game",
            tone: "good",
        });
    // A stable sort, so two things in one moment stay as written above.
    return lines.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
};
