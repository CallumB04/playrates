import { useState } from "react";
import type { AdminOnboarding, OnboardingAim } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import Dropdown from "../../../components/ui/Dropdown";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import SectionHeader from "../components/SectionHeader";
import { roughTime } from "../lib/adminFormat";
import { aimsIn, ANSWER_LABELS } from "../lib/aims";
import { onboardingPoints } from "../lib/journeyPoints";
import JourneyPlot from "./JourneyPlot";

type Route = "everyone" | OnboardingAim;

/** Where people stop: everyone, through the stages all routes share, or the
 *  people who took one route, through its own. */
const Journey = ({ data }: { data: AdminOnboarding }) => {
    const [picked, setRoute] = useState<Route>("everyone");
    const routes = (["everyone", ...aimsIn(data.results)] as const).map(
        (value) => ({ value, label: ANSWER_LABELS[value] })
    );
    // The one picked can go with a change of period.
    const route = routes.some((r) => r.value === picked) ? picked : "everyone";
    const steps = data.journeys[route];
    const joined = data.results.find((r) => r.answer === route)?.joined ?? 0;
    return (
        <section>
            <SectionHeader
                title="The journey"
                note={
                    data.typicalSeconds !== null &&
                    `${roughTime(data.typicalSeconds)} to finish, usually`
                }
                trailing={
                    <>
                        <SegmentedChoice
                            label="Route"
                            value={route}
                            onChange={setRoute}
                            segments={routes}
                            className="max-lg:hidden"
                        />
                        <Dropdown
                            options={routes}
                            value={route}
                            onChange={(value) => setRoute(value as Route)}
                            aria-label="Route"
                            className="w-full sm:w-64 lg:hidden"
                        />
                    </>
                }
            />
            {steps ? (
                <div className={cardClass()}>
                    <JourneyPlot
                        key={route}
                        points={onboardingPoints(steps)}
                        joined={joined}
                    />
                </div>
            ) : (
                <EmptyNote>No one has chosen this yet.</EmptyNote>
            )}
        </section>
    );
};

export default Journey;
