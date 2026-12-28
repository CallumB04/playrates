import {
    ONBOARDING_AIMS,
    ONBOARDING_GENRE_LABELS,
    type AdminOnboarding,
    type AdminOnboardingResult,
} from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import Progress from "../../../components/ui/Progress";
import { cn } from "../../../lib/cn";
import { formatCount, plural } from "../../../lib/format";
import SectionHeader from "../components/SectionHeader";
import { share } from "../lib/adminFormat";
import { ANSWER_LABELS } from "../lib/aims";

type Answer = Exclude<AdminOnboardingResult["answer"], "everyone">;

const ANSWERS: Answer[] = [...ONBOARDING_AIMS, "none"];
const FILLS: Record<Answer, string> = {
    played: "bg-chart-1",
    backlog: "bg-chart-2",
    new: "bg-chart-3",
    around: "bg-chart-4",
    none: "bg-content-muted",
};

const Genres = ({
    genres,
    people,
}: {
    genres: AdminOnboarding["genres"];
    people: number;
}) => (
    <div className="flex flex-col gap-3 border-t border-subtle pt-5">
        <h3 className="text-label text-content-secondary">Genres picked</h3>
        <ol className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
            {genres.map(({ genre, people: picked }) => (
                <li key={genre}>
                    <span className="flex items-baseline justify-between gap-3 text-body-sm">
                        <span className="font-medium text-content">
                            {ONBOARDING_GENRE_LABELS[genre]}
                        </span>
                        <span className="font-mono text-content">
                            {formatCount(picked)}
                        </span>
                    </span>
                    <span
                        aria-hidden
                        className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-sunken"
                    >
                        <span
                            className={cn(
                                "block h-full rounded-full",
                                FILLS.new
                            )}
                            style={{ width: share(picked, people) }}
                        />
                    </span>
                </li>
            ))}
        </ol>
    </div>
);

/** What everyone who joined said brings them here: the answers, and no
 *  answer, add up to them all. */
const Choices = ({
    data: { results, changed, genres },
    joined,
}: {
    data: AdminOnboarding;
    joined: number;
}) => {
    const count = (answer: Answer) =>
        results.find((r) => r.answer === answer)?.joined ?? 0;
    return (
        <section>
            <SectionHeader
                title="What they choose"
                note={`${formatCount(joined)} joined${
                    changed > 0
                        ? ` · ${formatCount(changed)} changed their answer`
                        : ""
                }`}
            />
            <div className={cardClass("flex flex-col gap-5")}>
                <Progress
                    size="lg"
                    label="Share of each answer"
                    segments={ANSWERS.map((a) => ({
                        key: a,
                        value: count(a) / joined,
                        className: FILLS[a],
                    }))}
                />
                <dl className="grid gap-x-3 gap-y-3 lg:grid-cols-5">
                    {ANSWERS.map((a) => (
                        <div
                            key={a}
                            className="flex items-center justify-between gap-3 lg:flex-col lg:items-start lg:gap-2"
                        >
                            <dt className="flex items-center gap-1.5 text-body-sm whitespace-nowrap text-content-secondary">
                                <span
                                    aria-hidden
                                    className={cn(
                                        "size-2 shrink-0 rounded-full",
                                        FILLS[a]
                                    )}
                                />
                                {ANSWER_LABELS[a]}
                            </dt>
                            <dd className="flex items-baseline gap-2.5 max-lg:flex-row-reverse">
                                <span className="font-display text-title text-content tabular-nums max-lg:min-w-16 max-lg:text-right">
                                    {share(count(a), joined)}
                                </span>
                                <span className="text-label whitespace-nowrap text-content-muted">
                                    {formatCount(count(a))}
                                    <span className="max-sm:sr-only">
                                        {" "}
                                        {plural(count(a), "person", "people")}
                                    </span>
                                </span>
                            </dd>
                        </div>
                    ))}
                </dl>
                {genres.length > 0 && (
                    <Genres genres={genres} people={count("new")} />
                )}
            </div>
        </section>
    );
};

export default Choices;
