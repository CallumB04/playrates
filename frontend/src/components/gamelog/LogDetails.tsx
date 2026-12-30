import { useMemo } from "react";
import Field from "../ui/Field";
import { Input, NumberInput } from "../ui/Input";
import Progress from "../ui/Progress";
import { cn } from "../../lib/cn";
import { completionTone } from "../../lib/completionTone";
import {
    achievementFraction,
    fieldsFor,
    HOURS_HINT,
    unreadableHours,
    type LogAction,
    type LogDraft,
} from "./logEditorReducer";
import LogPlatform, { type LogPlatformProps } from "./LogPlatform";
import TodayButton from "./TodayButton";

interface LogDetailsProps {
    draft: LogDraft;
    dispatch: (action: LogAction) => void;
    /** Null where the platform isn't asked for here. */
    platform: Omit<LogPlatformProps, "value"> | null;
}

/** The hours, dates, platform and achievements of a log. */
const LogDetails = ({ draft, dispatch, platform }: LogDetailsProps) => {
    const progress = useMemo(() => achievementFraction(draft), [draft]);
    const fields = fieldsFor(draft.status);
    return (
        <div className="flex flex-col gap-5">
            <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 sm:grid-cols-4 sm:gap-3.5">
                {fields.has("hoursPlayed") && (
                    <Field
                        label="Hours played"
                        error={
                            unreadableHours(draft.hoursPlayed)
                                ? HOURS_HINT
                                : undefined
                        }
                    >
                        {(a11y) => (
                            <Input
                                inputMode="decimal"
                                autoComplete="off"
                                placeholder="0"
                                className="font-mono tabular-nums"
                                value={draft.hoursPlayed}
                                onChange={(e) =>
                                    dispatch({
                                        type: "set",
                                        field: "hoursPlayed",
                                        value: e.target.value,
                                    })
                                }
                                {...a11y}
                            />
                        )}
                    </Field>
                )}
                <Field
                    label="Hours to beat"
                    error={
                        unreadableHours(draft.hoursToBeat)
                            ? HOURS_HINT
                            : undefined
                    }
                >
                    {(a11y) => (
                        <Input
                            inputMode="decimal"
                            autoComplete="off"
                            placeholder="0"
                            className="font-mono tabular-nums"
                            value={draft.hoursToBeat}
                            onChange={(e) =>
                                dispatch({
                                    type: "set",
                                    field: "hoursToBeat",
                                    value: e.target.value,
                                })
                            }
                            {...a11y}
                        />
                    )}
                </Field>
                {fields.has("startDate") && (
                    <Field
                        label="Started"
                        action={
                            <TodayButton
                                field="started"
                                onPick={(today) =>
                                    dispatch({
                                        type: "set",
                                        field: "startDate",
                                        value: today,
                                    })
                                }
                            />
                        }
                    >
                        {(a11y) => (
                            <Input
                                type="date"
                                value={draft.startDate}
                                onChange={(e) =>
                                    dispatch({
                                        type: "set",
                                        field: "startDate",
                                        value: e.target.value,
                                    })
                                }
                                {...a11y}
                            />
                        )}
                    </Field>
                )}
                {fields.has("finishDate") && (
                    <Field
                        label="Finished"
                        action={
                            <TodayButton
                                field="finished"
                                onPick={(today) =>
                                    dispatch({
                                        type: "set",
                                        field: "finishDate",
                                        value: today,
                                    })
                                }
                            />
                        }
                    >
                        {(a11y) => (
                            <Input
                                type="date"
                                value={draft.finishDate}
                                onChange={(e) =>
                                    dispatch({
                                        type: "set",
                                        field: "finishDate",
                                        value: e.target.value,
                                    })
                                }
                                {...a11y}
                            />
                        )}
                    </Field>
                )}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
                {platform && <LogPlatform value={draft.system} {...platform} />}

                {fields.has("achievements") && (
                    <div>
                        <div className="mb-2 flex items-baseline justify-between text-label">
                            <span className="text-content-muted">
                                Achievements
                            </span>
                            {progress !== null && (
                                <span
                                    className={cn(
                                        "font-semibold tabular-nums",
                                        completionTone(progress).text
                                    )}
                                >
                                    {Math.round(Math.min(1, progress) * 100)}%
                                </span>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-3.5 sm:flex-nowrap">
                            <div className="flex w-full items-center gap-2.5 sm:w-auto">
                                <NumberInput
                                    min={0}
                                    aria-label="Achievements completed"
                                    placeholder="0"
                                    value={draft.achievementsCompleted}
                                    onChange={(e) =>
                                        dispatch({
                                            type: "set",
                                            field: "achievementsCompleted",
                                            value: e.target.value,
                                        })
                                    }
                                    className="sm:w-22! sm:shrink-0"
                                />
                                <span className="font-mono text-label text-content-muted">
                                    of
                                </span>
                                <NumberInput
                                    min={0}
                                    aria-label="Achievements total"
                                    placeholder="0"
                                    value={draft.achievementsTotal}
                                    onChange={(e) =>
                                        dispatch({
                                            type: "set",
                                            field: "achievementsTotal",
                                            value: e.target.value,
                                        })
                                    }
                                    className="sm:w-22! sm:shrink-0"
                                />
                            </div>
                            <Progress
                                size="lg"
                                value={progress ?? 0}
                                label="Achievement progress"
                                fillClassName={
                                    completionTone(progress ?? 0).fill
                                }
                                className="w-full bg-(--border-strong)! sm:ml-1.5 sm:w-auto sm:flex-1"
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LogDetails;
