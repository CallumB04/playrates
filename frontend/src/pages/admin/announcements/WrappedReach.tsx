import type { ReactNode } from "react";
import {
    WRAPPED_CLOSES_DAY,
    WRAPPED_MIN_GAMES,
    type AdminWrapped,
} from "@playrates/shared";
import { useAdminWrappedAudience } from "../../../hooks/queries/useAdmin";
import { formatCountOf } from "../../../lib/format";

const Who = ({ names }: { names: string[] }) =>
    names.length > 0 && (
        <details>
            <summary className="cursor-pointer py-3 text-body-sm text-content-secondary sm:py-0">
                See who
            </summary>
            <p className="max-h-48 overflow-y-auto pt-1 text-body-sm break-words text-content-secondary">
                {names.join(", ")}
            </p>
        </details>
    );

const Part = ({
    title,
    names = [],
    children,
}: {
    title: string;
    names?: string[];
    children: ReactNode;
}) => (
    <li className="flex flex-col gap-1">
        <p className="text-body-sm font-medium text-content">{title}</p>
        <p className="text-body-sm text-content-secondary">{children}</p>
        <Who names={names} />
    </li>
);

/**
 * What publishing the year's Wrapped does and who hears of it: before, who
 * it would reach now; after, who it did.
 */
const WrappedReach = ({ wrapped }: { wrapped: AdminWrapped }) => {
    const { data: reach } = useAdminWrappedAudience();
    const published = wrapped.publishedAt !== null;
    const titled = (kind: string, names?: string[]) =>
        names ? `${kind}: ${formatCountOf(names.length, "member")}` : kind;

    return (
        <div className="flex flex-col gap-3">
            <h3 className="text-body-sm font-semibold text-content">
                {published ? "What publishing did" : "What publishing does"}
                {reach && `, out of ${formatCountOf(reach.members, "member")}`}
            </h3>
            <ul className="flex flex-col gap-3">
                {published && reach?.opened && (
                    <Part
                        title={titled("Opened their own", reach.opened)}
                        names={reach.opened}
                    >
                        Members who’ve looked at their own Wrapped, once each
                        however often they go back.
                        {wrapped.year === 2026 &&
                            " Counted from v1.2.2, so anyone who only opened it before then isn’t here."}
                    </Part>
                )}
                <Part title="Home pages and profiles">
                    Everyone with a Wrapped {published ? "has" : "gets"} it on
                    their home page and profile until {WRAPPED_CLOSES_DAY}{" "}
                    January. It takes {WRAPPED_MIN_GAMES} games started or
                    finished in {wrapped.year}, or logged in {wrapped.year} for
                    someone with no dates in the year.
                </Part>
                <Part
                    title={titled("In-app notification", reach?.notified)}
                    names={reach?.notified}
                >
                    {published
                        ? "Everyone told so far. Anyone who gets a Wrapped later is told as soon as they do."
                        : "Everyone with a Wrapped who’s been here in the last 90 days. Anyone who gets one later is told as soon as they do."}
                </Part>
                <Part
                    title={titled("Email", reach?.emailed)}
                    names={reach?.emailed}
                >
                    {wrapped.emailed
                        ? "Everyone who had news emails on, with or without a Wrapped. It only goes once."
                        : "Everyone with news emails on, with or without a Wrapped. It only goes once."}
                </Part>
            </ul>
        </div>
    );
};

export default WrappedReach;
