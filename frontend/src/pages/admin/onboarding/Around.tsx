import type { AdminOnboarding } from "@playrates/shared";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { formatCount } from "../../../lib/format";
import { roughTime, share } from "../lib/adminFormat";

const IMPORT_NAMES = { steam: "Steam", sheet: "Spreadsheet" };
const DEVICE_NAMES = { phone: "Phone", computer: "Computer" };

/** A small table: a name to each row, a few figures across. */
const Table = ({
    title,
    columns,
    rows,
}: {
    title: string;
    columns: string[];
    rows: { name: string; figures: string[] }[];
}) => (
    <section className={cardClass()}>
        <table className="w-full">
            <thead>
                <tr className="align-baseline text-label-sm text-content-muted">
                    <th
                        scope="col"
                        className="text-left text-heading font-semibold text-content"
                    >
                        {title}
                    </th>
                    {columns.map((c) => (
                        <th
                            key={c}
                            scope="col"
                            className="pl-3 text-right font-normal whitespace-nowrap"
                        >
                            {c}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map((row) => (
                    <tr key={row.name} className="align-baseline">
                        <th
                            scope="row"
                            className="pt-4 text-left text-body-sm font-medium text-content-secondary"
                        >
                            {row.name}
                        </th>
                        {row.figures.map((f, i) => (
                            <td
                                key={columns[i]}
                                className={figureClass(
                                    "lg",
                                    "pt-4 pl-3 text-right"
                                )}
                            >
                                {f}
                            </td>
                        ))}
                    </tr>
                ))}
            </tbody>
        </table>
    </section>
);

/** Imports, how long it takes, and what it's done on. */
const Around = ({
    data: { imports, devices, typicalSeconds },
    finished,
}: {
    data: AdminOnboarding;
    finished: number;
}) => (
    <div className="grid gap-4 lg:grid-cols-3">
        <Table
            title="Imports"
            columns={["Started", "Finished", "Gave up"]}
            rows={(["steam", "sheet"] as const).map((kind) => {
                const row = imports.find((i) => i.kind === kind);
                const started = row?.started ?? 0;
                const done = row?.finished ?? 0;
                return {
                    name: IMPORT_NAMES[kind],
                    figures: [started, done, started - done].map(formatCount),
                };
            })}
        />
        <Table
            title="Device"
            columns={["People", "Finished", "Rate"]}
            rows={(["phone", "computer"] as const).map((device) => {
                const row = devices.find((d) => d.device === device);
                return {
                    name: DEVICE_NAMES[device],
                    figures: [
                        formatCount(row?.joined ?? 0),
                        formatCount(row?.finished ?? 0),
                        share(row?.finished ?? 0, row?.joined ?? 0),
                    ],
                };
            })}
        />
        <section className={cardClass("flex flex-col justify-between gap-4")}>
            <h3 className="text-heading text-content">Typical time</h3>
            <p>
                <span className="block font-display text-title text-content">
                    {typicalSeconds === null ? "–" : roughTime(typicalSeconds)}
                </span>
                <span className="mt-2 block text-label text-content-muted">
                    {formatCount(finished)} finished
                </span>
            </p>
        </section>
    </div>
);

export default Around;
