import type { AdminOverview } from "@playrates/shared";
import { formatCount } from "../../../lib/format";
import BarPlot from "../components/BarPlot";
import LinePlot from "../components/LinePlot";
import { RANGE_LABELS } from "../lib/adminFormat";
import { addedIn, runningTotal } from "../lib/plot";
import { Change } from "./Change";
import InsightCard from "./InsightCard";

const HEIGHT = 48;

/** Who there is, who's new and who's around, each with its shape over the
 *  period. The same drawings as in their popups, only smaller and still. */
const KeyFigures = ({
    data,
    open,
}: {
    data: AdminOverview;
    open: (o: "total" | "signups" | "active") => void;
}) => {
    const range = RANGE_LABELS[data.range];
    const { totals, period, series } = data;
    return (
        <div className="grid gap-4 lg:grid-cols-3">
            <InsightCard
                size="key"
                label="Total users"
                value={formatCount(totals.users)}
                note={addedIn(period.signups.current, range)}
                onOpen={() => open("total")}
            >
                <LinePlot
                    still
                    series={[
                        {
                            key: "accounts",
                            label: "Accounts",
                            values: runningTotal(
                                totals.users,
                                series.map((p) => p.signups)
                            ),
                            color: "var(--color-brand)",
                        },
                    ]}
                    label={`Accounts in total over ${range}`}
                    describe={() => ""}
                    height={HEIGHT}
                />
            </InsightCard>
            <InsightCard
                size="key"
                label="New sign-ups"
                value={formatCount(period.signups.current)}
                note={<Change figure={period.signups} previous={range} />}
                onOpen={() => open("signups")}
            >
                {/* With none, the zero says it: a row of stubs looks broken. */}
                {period.signups.current > 0 && (
                    <BarPlot
                        still
                        bars={series.map((p) => ({
                            key: p.bucket,
                            segments: [
                                {
                                    key: "v",
                                    value: p.signups,
                                    className: "bg-chart-4",
                                },
                            ],
                        }))}
                        label={`New accounts each ${data.bucket}, over ${range}`}
                        describe={() => ""}
                        height={HEIGHT}
                    />
                )}
            </InsightCard>
            <InsightCard
                size="key"
                label="Active in the last 7 days"
                value={formatCount(totals.wau)}
                note={<Change figure={data.activeWeek} previous="week" />}
                onOpen={() => open("active")}
            >
                <LinePlot
                    still
                    series={[
                        {
                            key: "week",
                            label: "People",
                            // The seven days to each day, so the line ends
                            // on the figure beside it.
                            values: series.map((p) =>
                                data.bucket === "week" ? p.active : p.activeWeek
                            ),
                            color: "var(--color-chart-2)",
                        },
                    ]}
                    label={`People who used PlayRates in the 7 days to each ${data.bucket}, over ${range}`}
                    describe={() => ""}
                    height={HEIGHT}
                />
            </InsightCard>
        </div>
    );
};

export default KeyFigures;
