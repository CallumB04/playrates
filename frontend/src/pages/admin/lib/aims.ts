import type { AdminOnboardingResult, OnboardingAim } from "@playrates/shared";

/** What brings people here, in the words they were asked it in. */
export const AIM_LABELS: Record<OnboardingAim, string> = {
    played: "Log games I’ve played",
    backlog: "Sort out my backlog",
    new: "Find something new",
    around: "Just looking around",
};

/** The answers to show for a period. Just looking around stopped being one
 *  in v1.2.2, so it's there only where someone gave it. */
export const aimsIn = (results: AdminOnboardingResult[]): OnboardingAim[] =>
    (Object.keys(AIM_LABELS) as OnboardingAim[]).filter(
        (aim) =>
            aim !== "around" ||
            results.some((r) => r.answer === aim && r.joined > 0)
    );

export const ANSWER_LABELS: Record<AdminOnboardingResult["answer"], string> = {
    everyone: "Everyone",
    ...AIM_LABELS,
    none: "Hasn’t answered",
};
