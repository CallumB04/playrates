import {
    onboardingRoute,
    type Onboarding,
    type OnboardingAim,
    type OnboardingStep,
} from "@playrates/shared";

/** Where to pick it up: the step they'd got to, if it's still on their way. */
export const resumeAt = ({ aim, step }: Onboarding): OnboardingStep =>
    onboardingRoute(aim).includes(step) ? step : "question";

const beside = (by: 1 | -1) => (step: OnboardingStep, aim: OnboardingAim) => {
    const route = onboardingRoute(aim);
    return route[route.indexOf(step) + by] ?? step;
};
export const stepAfter = beside(1);
export const stepBefore = beside(-1);

/** Going back doesn't undo what's been done, so only a step further on is
 *  worth keeping as the place to pick it up. */
export const isFurther = (
    step: OnboardingStep,
    than: OnboardingStep,
    aim: OnboardingAim | null
): boolean => {
    const route = onboardingRoute(aim);
    return route.indexOf(step) > route.indexOf(than);
};

/** How full the bar is. The question has some already: signing up was it. */
export const progressAt = (
    step: OnboardingStep,
    aim: OnboardingAim | null
): number => {
    // Before an answer every route is as long as every other.
    const route = onboardingRoute(aim ?? "played");
    return (route.indexOf(step) + 1) / route.length;
};
