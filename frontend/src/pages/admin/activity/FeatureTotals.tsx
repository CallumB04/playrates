import { ACTIVITY_GROUPS } from "@playrates/shared";
import type { AdminActivityScope } from "../../../api";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import {
    useAdminActivityCounts,
    useAdminActivityMembers,
} from "../../../hooks/queries/useAdmin";
import { formatCount, formatCountOf } from "../../../lib/format";
import { KIND_LABELS } from "./activityPresentation";

/** How much each feature is used, and by how many people: one keen member
 *  isn't the same as everyone. */
const FeatureTotals = ({ scope }: { scope: AdminActivityScope }) => {
    const { data: counts } = useAdminActivityCounts(scope);
    const { data: members } = useAdminActivityMembers(scope);
    return (
        <dl
            aria-label="How much each is used"
            className={cardClass(
                "mb-4 grid grid-cols-2 gap-x-4 gap-y-5 px-4 py-4 sm:grid-cols-4 sm:px-5",
                { padding: "none" }
            )}
        >
            {ACTIVITY_GROUPS.features.map((kind) => (
                <div key={kind} className="flex flex-col gap-1">
                    <dt className="text-label text-content-muted">
                        {KIND_LABELS[kind]}
                    </dt>
                    <dd className={figureClass("lg")}>
                        {counts ? formatCount(counts[kind] ?? 0) : "–"}
                    </dd>
                    <dd className="text-label-sm text-content-muted">
                        {members
                            ? `by ${formatCountOf(members[kind] ?? 0, "member")}`
                            : "–"}
                    </dd>
                </div>
            ))}
        </dl>
    );
};

export default FeatureTotals;
