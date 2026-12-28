import { useState } from "react";
import {
    ONBOARDING_AIMS,
    type AdminOnboarding,
    type OnboardingAim,
} from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import Dropdown from "../../../components/ui/Dropdown";
import { EmptyNote } from "../../../components/ui/EmptyPlate";
import SegmentedChoice from "../../../components/ui/SegmentedChoice";
import SectionHeader from "../components/SectionHeader";
import { ANSWER_LABELS } from "../lib/aims";
import { onboardingPoints } from "../lib/journeyPoints";
import JourneyPlot from "./JourneyPlot";

type Route = "everyone" | OnboardingAim;

const ROUTES = (["everyone", ...ONBOARDING_AIMS] as const).map((value) => ({
    value,
    label: ANSWER_LABELS[value],
}));

/** Where people stop: everyone, through the stages all routes share, or the
 *  people who took one route, through its own. */
const Journey = ({ data }: { data: AdminOnboarding }) => {
    const [route, setRoute] = useState<Route>("everyone");
    const steps = data.journeys[route];
    const joined = data.results.find((r) => r.answer === route)?.joined ?? 0;
    return (
        <section>
            <SectionHeader
                title="The journey"
                trailing={
                    <>
                        <SegmentedChoice
                            label="Route"
                            value={route}
                            onChange={setRoute}
                            segments={ROUTES}
                            className="max-lg:hidden"
                        />
                        <Dropdown
                            options={ROUTES}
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
