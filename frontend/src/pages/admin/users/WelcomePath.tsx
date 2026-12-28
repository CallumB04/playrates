import { useWelcomePath } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { displayTimeZone, formatDate } from "../../../lib/format";
import { AIM_LABELS } from "../lib/aims";
import { pathLines } from "../lib/welcomePath";

const clock = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-GB", {
        timeZone: displayTimeZone(),
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    });

/** What one member opened and pressed on their way in, in order, up to
 *  where they stopped. Nothing for someone who joined before it was kept. */
const WelcomePath = ({ userId }: { userId: string }) => {
    const { data: path } = useWelcomePath(userId);
    if (!path) return null;
    const lines = pathLines(path);
    return (
        <section>
            <h3 className="flex items-baseline justify-between gap-3 border-b border-subtle pb-2 text-label text-content-muted">
                Onboarding
                {path.aim && (
                    <span className="font-medium text-content">
                        {AIM_LABELS[path.aim]}
                    </span>
                )}
            </h3>
            <ol className="mt-2 flex flex-col">
                {lines.map((line, i) => {
                    const day = formatDate(line.at);
                    const newDay =
                        i === 0 || day !== formatDate(lines[i - 1]!.at);
                    return (
                        <li
                            key={i}
                            className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-x-3 py-1"
                        >
                            {newDay && (
                                <span className="col-span-full pt-1 text-label-sm text-content-muted">
                                    {day}
                                </span>
                            )}
                            <time
                                dateTime={line.at}
                                className="font-mono text-label-sm text-content-muted"
                            >
                                {clock(line.at)}
                            </time>
                            <span
                                className={cn(
                                    "text-body-sm break-words",
                                    line.tone === "bad"
                                        ? "text-danger"
                                        : line.tone === "good"
                                          ? "text-success"
                                          : "text-content"
                                )}
                            >
                                {line.text}
                            </span>
                        </li>
                    );
                })}
                {!path.finishedAt && (
                    <li className="py-1 pl-[5.25rem] text-body-sm font-medium text-warning">
                        Stopped here
                    </li>
                )}
            </ol>
        </section>
    );
};

export default WelcomePath;
