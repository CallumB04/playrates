import type {
    AdminOnboardingPoint,
    AdminWelcome,
    JoinStep,
    OnboardingStage,
} from "@playrates/shared";
import { formatCount } from "../../../lib/format";

export interface JourneyPoint {
    name: string;
    passed: number;
    /** What happened there: "25 completed", "7 skipped", "4 stopped here". */
    parts: string[];
}

const WELCOME_NAMES: Record<JoinStep, string> = {
    joined: "Joined",
    confirmed: "Email",
    username: "Username",
    you: "Profile",
    privacy: "Privacy",
    games: "Games",
    rate: "Ratings",
    tour: "Tour",
    done: "First game",
};

const STAGE_NAMES: Record<OnboardingStage, string> = {
    joined: "Joined",
    confirmed: "Email",
    username: "Username",
    question: "Question",
    games: "First games",
    played: "Games",
    played_rate: "Ratings",
    backlog: "Backlog",
    spin: "Spin",
    genres: "Genres",
    wishlist: "Wishlist",
    look: "Make it yours",
    visibility: "Privacy",
    finish: "Finished",
};

const part = (n: number, words: string) =>
    n > 0 ? [`${formatCount(n)} ${words}`] : [];

/** Each step of the new onboarding with how many got past it, and how. */
export const onboardingPoints = (
    steps: AdminOnboardingPoint[]
): JourneyPoint[] =>
    steps.map((s, i) => {
        const did = s.passed - s.skipped - s.nothingToAsk;
        const before = steps[i - 1];
        const words =
            { joined: "signed up", finish: "finished" }[s.step as string] ??
            "completed";
        return {
            name: STAGE_NAMES[s.step],
            passed: s.passed,
            parts: [
                `${formatCount(did)} ${words}`,
                ...part(s.skipped, "skipped"),
                ...part(s.nothingToAsk, "with nothing to do"),
                ...part(before ? before.passed - s.passed : 0, "stopped here"),
            ],
        };
    });

/** The old welcome's steps the same way. */
export const journeyPoints = (steps: AdminWelcome["steps"]): JourneyPoint[] =>
    steps.map((s, i) => {
        const passed = s.passed ?? s.reached;
        const skipped = s.passedSkipping ?? 0;
        const nothing = s.nothingToAsk ?? 0;
        const importing = s.byImport ?? 0;
        const did = passed - skipped - nothing - importing;
        const before = steps[i - 1];
        const lost = before ? (before.passed ?? before.reached) - passed : 0;
        const parts = {
            joined: [`${formatCount(passed)} signed up`],
            done: [
                `${formatCount(did)} finished and logged a game`,
                ...part(importing, "logged by importing"),
                ...part(lost, "got here without logging one"),
            ],
        }[s.step as string] ?? [
            `${formatCount(did)} completed`,
            ...part(skipped, "skipped"),
            ...part(nothing, "with nothing to do"),
            ...part(importing, "importing from Steam"),
            ...part(lost, "stopped here"),
        ];
        return { name: WELCOME_NAMES[s.step], passed, parts };
    });
