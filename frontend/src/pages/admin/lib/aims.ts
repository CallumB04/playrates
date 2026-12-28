import type { AdminOnboardingResult, OnboardingAim } from "@playrates/shared";

/** What brings people here, in the words they were asked it in. */
export const AIM_LABELS: Record<OnboardingAim, string> = {
    played: "Log games I’ve played",
    backlog: "Sort out my backlog",
    new: "Find something new",
    around: "Just looking around",
};

export const ANSWER_LABELS: Record<AdminOnboardingResult["answer"], string> = {
    everyone: "Everyone",
    ...AIM_LABELS,
    none: "Hasn’t answered",
};
