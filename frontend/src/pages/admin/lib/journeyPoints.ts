import type { AdminWelcome, JoinStep } from "@playrates/shared";
import { formatCount } from "../../../lib/format";

interface JourneyPoint {
    step: JoinStep;
    passed: number;
    /** What happened there, in words: "25 completed, 7 skipped, 4 stopped
     *  here". */
    words: string;
}

/** Each step with how many got past it, and how. */
export const journeyPoints = (steps: AdminWelcome["steps"]): JourneyPoint[] =>
    steps.map((s, i) => {
        const passed = s.passed ?? s.reached;
        const skipped = s.passedSkipping ?? 0;
        const nothing = s.nothingToAsk ?? 0;
        const importing = s.byImport ?? 0;
        const did = passed - skipped - nothing - importing;
        const before = steps[i - 1];
        const lost = before ? (before.passed ?? before.reached) - passed : 0;
        const part = (n: number, words: string) =>
            n > 0 ? [`${formatCount(n)} ${words}`] : [];
        const words = {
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
        return { step: s.step, passed, words: words.join(", ") };
    });
