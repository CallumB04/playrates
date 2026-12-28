import { ONBOARDING_AIMS, type AdminOnboardingResult } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { cn } from "../../../lib/cn";
import { formatCount, formatCountOf } from "../../../lib/format";
import SectionHeader from "../components/SectionHeader";
import { share } from "../lib/adminFormat";
import { ANSWER_LABELS } from "../lib/aims";

const GRID =
    "sm:grid sm:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))] sm:items-center sm:gap-x-4";

interface Cell {
    label: string;
    value: string;
    detail: string;
}

const rate = (label: string, back: number, of: number): Cell => ({
    label,
    value: share(back, of),
    detail:
        of === 0 ? "Too soon" : `${formatCount(back)} of ${formatCount(of)}`,
});

const cells = (r: AdminOnboardingResult): Cell[] => [
    rate("Finished", r.finished, r.joined),
    {
        label: "Games on day one",
        value:
            r.dayOne.of === 0
                ? "–"
                : (r.dayOne.games / r.dayOne.of).toLocaleString("en-GB", {
                      maximumFractionDigits: 1,
                  }),
        detail:
            r.dayOne.of === 0
                ? "Too soon"
                : `${formatCount(r.dayOne.three)} of ${formatCount(r.dayOne.of)} added 3+`,
    },
    rate("Back after a week", r.backWeek.back, r.backWeek.of),
    rate("Back after a month", r.backMonth.back, r.backMonth.of),
];

/** Whether it worked, a row for each answer under everyone's. */
const Results = ({ results }: { results: AdminOnboardingResult[] }) => {
    const rows = (["everyone", ...ONBOARDING_AIMS] as const).flatMap(
        (answer) => results.find((r) => r.answer === answer) ?? []
    );
    return (
        <section>
            <SectionHeader title="Did it work" />
            <div className={cardClass("px-4 sm:px-5", { padding: "none" })}>
                <div
                    aria-hidden
                    className={cn(
                        "hidden border-b border-subtle py-3 text-label text-content-muted",
                        GRID
                    )}
                >
                    <span />
                    {cells(rows[0]!).map((c) => (
                        <span key={c.label}>{c.label}</span>
                    ))}
                </div>
                <ul className="divide-y divide-subtle">
                    {rows.map((r) => (
                        <li key={r.answer} className={cn("py-4", GRID)}>
                            <span className="flex items-baseline justify-between gap-3 sm:flex-col sm:gap-0.5">
                                <span className="text-name text-content">
                                    {ANSWER_LABELS[r.answer]}
                                </span>
                                <span className="text-label text-content-muted">
                                    {formatCountOf(
                                        r.joined,
                                        "person",
                                        "people"
                                    )}
                                </span>
                            </span>
                            <dl className="grid grid-cols-2 gap-4 max-sm:mt-3 sm:contents">
                                {cells(r).map((c) => (
                                    <div key={c.label}>
                                        <dt className="mb-1.5 text-label-sm text-content-muted sm:sr-only">
                                            {c.label}
                                        </dt>
                                        <dd>
                                            <span
                                                className={figureClass(
                                                    "lg",
                                                    "block"
                                                )}
                                            >
                                                {c.value}
                                            </span>
                                            <span className="mt-1.5 block text-label-sm text-content-muted">
                                                {c.detail}
                                            </span>
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
};

export default Results;
