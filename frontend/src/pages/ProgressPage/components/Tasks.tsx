import { Link } from "react-router-dom";
import { Check, RefreshCw } from "lucide-react";
import type { Progress, QuestState } from "@playrates/shared";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import { buttonClass } from "../../../components/ui/buttonClass";
import Panel from "../../../components/ui/Panel";
import { useAuth } from "../../../contexts/AuthContext";
import { useNotify } from "../../../contexts/NotificationContext";
import { useSwapQuest } from "../../../hooks/queries/useProgress";
import { cn } from "../../../lib/cn";
import { memberMessage } from "../../../lib/errorMessage";
import { plural } from "../../../lib/format";
import { questPath } from "../../../lib/questPath";
import { daysLeft } from "../lib/daysLeft";

const Tasks = ({ data }: { data: Progress }) => (
    <Panel title="Tasks" bodyClassName="flex flex-col gap-4 p-4">
        <TaskGroup
            title="This week"
            tasks={data.quests.week}
            days={daysLeft(data.periods.week.end)}
            swapsLeft={data.quests.swapsLeft}
        />
        <TaskGroup
            title="This month"
            tasks={data.quests.month}
            days={daysLeft(data.periods.month.end)}
        />
    </Panel>
);

const TaskGroup = ({
    title,
    tasks,
    days,
    swapsLeft = 0,
}: {
    title: string;
    tasks: QuestState[];
    days: number;
    /** Weekly only: one undone task a week can be traded for another. */
    swapsLeft?: number;
}) => (
    <section>
        <h3 className="flex items-baseline justify-between gap-3">
            <span className="font-display text-[17px] font-semibold text-content">
                {title}
            </span>
            <span className="font-mono text-label text-content-muted">
                {days} {plural(days, "day")} left
            </span>
        </h3>
        <ul className="mt-1 divide-y divide-subtle">
            {tasks.map((q) => (
                <TaskRow key={q.key} task={q} canSwap={swapsLeft > 0} />
            ))}
        </ul>
    </section>
);

const TaskRow = ({
    task: q,
    canSwap = false,
}: {
    task: QuestState;
    canSwap?: boolean;
}) => {
    const { user } = useAuth();
    const notify = useNotify();
    const swap = useSwapQuest();
    const to = !q.done && user ? questPath(q.key, user.username) : null;
    return (
        <li className="relative flex min-h-16 items-center gap-3.5 py-3">
            <span
                className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-full",
                    q.done ? "bg-action text-action-ink" : "ring-1 ring-strong"
                )}
            >
                {q.done && <Check size={15} strokeWidth={3} aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
                {/* The whole row goes there; the name is the link. */}
                {to ? (
                    <Link
                        to={to}
                        className="block font-display text-[16px] leading-snug font-medium text-content before:absolute before:inset-0 before:content-[''] hover:underline sm:truncate"
                    >
                        {q.label}
                    </Link>
                ) : (
                    <span
                        className={cn(
                            "block font-display text-[16px] leading-snug font-medium text-content sm:truncate",
                            q.done && "text-content-muted line-through"
                        )}
                    >
                        {q.label}
                    </span>
                )}
                <span className="mt-1.5 flex items-center gap-2">
                    <span className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-sunken sm:w-40">
                        <span
                            className={cn(
                                "block h-full rounded-full",
                                q.done ? "bg-action" : "bg-brand"
                            )}
                            style={{ width: `${(q.count / q.target) * 100}%` }}
                        />
                    </span>
                    <span className="font-mono text-label text-content-muted tabular-nums">
                        {q.count}/{q.target}
                    </span>
                </span>
            </span>
            <span
                className={cn(
                    "flex shrink-0 flex-col items-end gap-0.5 font-mono tabular-nums",
                    q.done ? "text-content-muted" : "text-content"
                )}
            >
                <span
                    className={cn(
                        "text-body-sm font-semibold",
                        !q.done && "text-brand-text"
                    )}
                >
                    +{q.xp} XP
                </span>
                <span
                    className="inline-flex items-center gap-1 text-label"
                    aria-label={`and ${q.tokens} tokens`}
                >
                    +{q.tokens}
                    <TokenCoin className="size-3.5" />
                </span>
            </span>
            {/* Over the row's link, which covers the rest of it. */}
            {canSwap && !q.done && !q.swapped && (
                <button
                    type="button"
                    onClick={() =>
                        swap.mutate(q.slot, {
                            onError: (error) =>
                                notify(
                                    memberMessage(
                                        error,
                                        "Couldn’t swap that task"
                                    ),
                                    "error"
                                ),
                        })
                    }
                    disabled={swap.isPending}
                    aria-label={`Swap ${q.label} for another task`}
                    className={buttonClass(
                        "ghost",
                        "relative z-10 -mr-1 min-h-11 gap-1 px-2 sm:min-h-8",
                        "sm"
                    )}
                >
                    <RefreshCw size={13} aria-hidden />
                    Swap
                </button>
            )}
        </li>
    );
};

export default Tasks;
