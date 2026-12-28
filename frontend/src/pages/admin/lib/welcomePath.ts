import type {
    AdminOnboardingPath,
    JoinStep,
    OnboardingStep,
    WelcomeAction,
    WelcomeEvent,
} from "@playrates/shared";
import { AIM_LABELS } from "./aims";

/** Each step on the way in, as the admin reads it. */
const STEP_LABELS: Record<WelcomeEvent["step"], string> = {
    you: "Name and picture",
    privacy: "Privacy",
    games: "Games they’ve played",
    rate: "Ratings",
    tour: "How it works",
    done: "Finished",
    question: "What brings you here",
    played: "Games they’ve played",
    played_rate: "Ratings",
    backlog: "Backlog",
    spin: "Spin",
    genres: "Genres",
    wishlist: "Wishlist",
    import: "Import",
    look: "Make it yours",
    visibility: "Who can see your profile",
    finish: "The finish",
};

/** Where someone who hasn't finished is now, for the list of people. */
export const JOIN_STEP_NOW: Record<
    Exclude<JoinStep, "done"> | OnboardingStep,
    string
> = {
    joined: "Email not confirmed",
    confirmed: "No username yet",
    username: "Not started",
    you: "Name and picture",
    privacy: "Privacy",
    games: "Picking games",
    rate: "Rating games",
    tour: "How it works",
    question: "Hasn’t answered",
    played: "Picking games",
    played_rate: "Rating games",
    backlog: "Adding a backlog",
    spin: "Spinning the picker",
    genres: "Picking genres",
    wishlist: "Adding a wishlist",
    look: "Making it theirs",
    visibility: "Privacy",
    finish: "Finished",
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
    back: () => "Went back",
    stop: () => "Gave up",
};

/** An import, by what was done about it. */
const IMPORTING: Partial<Record<WelcomeAction, string>> = {
    open: "Started",
    next: "Finished",
    stop: "Gave up on",
};
const IMPORT_KINDS = { steam: "a Steam import", sheet: "a spreadsheet import" };

const eventText = ({ step, action, detail }: WelcomeEvent): string => {
    const did = step === "import" && detail && IMPORTING[action];
    return did
        ? `${did} ${IMPORT_KINDS[detail]}`
        : PRESSED[action](STEP_LABELS[step]);
};

/** What pressing on from the question said: the first answer the first time,
 *  and the last one, if it's another, the last time. */
const answersByEvent = ({ aim, firstAim, events }: AdminOnboardingPath) => {
    const answers = new Map<WelcomeEvent, string>();
    const asked = events.filter(
        (e) => e.step === "question" && e.action === "next"
    );
    const last = asked.at(-1);
    if (aim && last && aim !== firstAim)
        answers.set(last, `Changed it to “${AIM_LABELS[aim]}”`);
    if (firstAim && asked[0])
        answers.set(asked[0], `Chose “${AIM_LABELS[firstAim]}”`);
    return answers;
};

/** Google and Discord confirm an email, and signing up by email picks a
 *  username, in the same moment: not steps of their own. */
const SAME_MOMENT = 5_000;

/** Everything that happened, oldest first. */
export const pathLines = (path: AdminOnboardingPath): PathLine[] => {
    const after = (at: string | null): at is string =>
        at !== null && Date.parse(at) - Date.parse(path.joinedAt) > SAME_MOMENT;
    const answers = answersByEvent(path);
    const lines: PathLine[] = [{ at: path.joinedAt, text: "Signed up" }];
    if (after(path.confirmedAt))
        lines.push({ at: path.confirmedAt, text: "Confirmed their email" });
    if (after(path.usernameAt))
        lines.push({ at: path.usernameAt, text: "Picked a username" });
    for (const event of path.events)
        lines.push({
            at: event.at,
            text: answers.get(event) ?? eventText(event),
        });
    // The answer is saved with the account, so it's known even when the step
    // never reached us.
    if (answers.size === 0 && path.aim && path.aimAt)
        lines.push({
            at: path.aimAt,
            text: `Chose “${AIM_LABELS[path.aim]}”`,
        });
    for (const { message, path: page, at } of path.errors)
        lines.push({
            at,
            text: `Hit an error on ${page}: ${message}`,
            tone: "bad",
        });
    if (path.finishedAt)
        lines.push({
            at: path.finishedAt,
            text: "Finished onboarding",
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
