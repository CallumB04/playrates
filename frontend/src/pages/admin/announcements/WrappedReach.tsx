import { useState } from "react";
import { Link } from "react-router-dom";
import type { AdminWrapped } from "@playrates/shared";
import { figureClass } from "../../../components/ui/figureClass";
import Popup from "../../../components/ui/Popup";
import { useAdminWrappedAudience } from "../../../hooks/queries/useAdmin";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";
import { share } from "../lib/adminFormat";

const NamesPopup = ({
    title,
    names,
    onClose,
}: {
    title: string;
    names: string[];
    onClose: () => void;
}) => (
    <Popup
        onClose={onClose}
        titleId="wrapped-names"
        width="w-full sm:max-w-lg"
        title={`${title}, ${formatCount(names.length)}`}
    >
        <ul className="grid gap-x-4 sm:grid-cols-2">
            {names.map((name) => (
                <li key={name}>
                    <Link
                        to={`/user/${name}`}
                        className="flex min-h-11 items-center truncate rounded-sm px-2 text-body-sm font-medium text-content hover:bg-surface-hover sm:min-h-9"
                    >
                        {name}
                    </Link>
                </li>
            ))}
        </ul>
    </Popup>
);

/** One number out of every member. Pressed, it names them. */
const Reach = ({
    label,
    names,
    members,
    unsent = false,
}: {
    label: string;
    names: string[];
    members: number;
    /** It should have gone, and didn't. */
    unsent?: boolean;
}) => {
    const [open, setOpen] = useState(false);
    const count = names.length;
    return (
        <li className="relative flex flex-col bg-surface-raised p-4 sm:p-5">
            <span className="text-label text-content-secondary">{label}</span>
            <span className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <span className={figureClass("display")}>
                    {formatCount(count)}
                </span>
                <span
                    className={cn(
                        "text-label",
                        unsent ? "text-warning" : "text-content-muted"
                    )}
                >
                    {unsent ? "Not sent" : share(count, members)}
                </span>
            </span>
            <span
                aria-hidden
                className="mt-4 block h-1.5 overflow-hidden rounded-full bg-surface-sunken"
            >
                <span
                    className="block h-full rounded-full bg-brand"
                    style={{
                        width: `${members > 0 ? (count / members) * 100 : 0}%`,
                    }}
                />
            </span>
            {count > 0 && (
                <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`${label}: see who`}
                    onClick={() => setOpen(true)}
                    className="absolute inset-0 cursor-pointer transition-colors hover:bg-content/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
                />
            )}
            {open && (
                <NamesPopup
                    title={label}
                    names={names}
                    onClose={() => setOpen(false)}
                />
            )}
        </li>
    );
};

/** Who the year's Wrapped has reached, or would if it went out now. */
const WrappedReach = ({ wrapped }: { wrapped: AdminWrapped }) => {
    const { data: reach } = useAdminWrappedAudience();
    if (!reach) return null;
    const published = wrapped.publishedAt !== null;
    const { members } = reach;

    return (
        <ul className="grid gap-px border-y border-subtle bg-subtle sm:auto-cols-fr sm:grid-flow-col">
            {published && reach.opened && (
                <Reach
                    label={
                        // Not counted until v1.2.2, a week after 2026's went out.
                        wrapped.year === 2026
                            ? "Opened theirs, since v1.2.2"
                            : "Opened theirs"
                    }
                    names={reach.opened}
                    members={members}
                />
            )}
            <Reach
                label={published ? "Notified" : "Would be notified"}
                names={reach.notified}
                members={members}
            />
            <Reach
                label={wrapped.emailed ? "Emailed" : "Would be emailed"}
                names={reach.emailed}
                members={members}
                unsent={published && !wrapped.emailed}
            />
        </ul>
    );
};

export default WrappedReach;
