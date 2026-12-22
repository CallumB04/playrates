import { useMemo } from "react";
import { ChevronDown } from "lucide-react";
import type { PlatformSystem } from "@playrates/shared";
import { cn } from "../../lib/cn";
import { completionTone } from "../../lib/completionTone";
import { formatPercent } from "../../lib/format";
import { systemOptions } from "../../lib/platformIcons";
import Dropdown from "../ui/Dropdown";
import Field from "../ui/Field";
import { Input, NumberInput } from "../ui/Input";
import Progress from "../ui/Progress";
import {
    achievementFraction,
    fieldsFor,
    filledDetails,
    HOURS_HINT,
    unreadableHours,
    type LogAction,
    type LogDraft,
} from "./logEditorReducer";
import TodayButton from "./TodayButton";

interface LogDetailsProps {
    draft: LogDraft;
    dispatch: (action: LogAction) => void;
    open: boolean;
    onToggle: () => void;
    /** Null where the platform isn't asked for here. */
    platform: {
        systems: PlatformSystem[];
        /** Has to name one, so "Not set" isn't offered. */
        required: boolean;
        onChange: (system: string) => void;
        error: string | null;
    } | null;
}

/** The rest is detail most logs never fill in, so it waits behind one press,
 *  open from the start where it's filled. */
const LogDetails = ({
    draft,
    dispatch,
    open,
    onToggle,
    platform,
}: LogDetailsProps) => {
    const progress = useMemo(() => achievementFraction(draft), [draft]);
    const fields = fieldsFor(draft.status);
    const filled = filledDetails(draft);
    return (
        <div className="border-t border-subtle pt-4">
            <button
                type="button"
                aria-expanded={open}
                aria-controls="log-details"
                onClick={onToggle}
                className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left text-label text-content-secondary hover:text-content sm:min-h-9"
            >
                <span>
                    {open ? "Fewer details" : "More details"}
                    {!open && filled > 0 && (
                        <span className="ml-2 text-content-muted">
                            {filled} filled in
                        </span>
                    )}
                </span>
                <ChevronDown
                    size={16}
                    aria-hidden
                    className={cn(
                        "shrink-0 transition-transform",
                        open && "rotate-180"
                    )}
                />
            </button>
            {open && (
                <div id="log-details" className="mt-3 flex flex-col gap-5">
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
                        {platform && (
                            <div>
                                <span
                                    id="log-platform-label"
                                    className="mb-2 block text-label text-content-muted"
                                >
                                    Platform
                                </span>
                                <Dropdown
                                    options={systemOptions(
                                        platform.systems,
                                        platform.required
                                            ? undefined
                                            : "Not set"
                                    )}
                                    value={draft.system}
                                    placeholder="Not set"
                                    aria-labelledby="log-platform-label"
                                    onChange={platform.onChange}
                                />
                                {platform.error && (
                                    <p
                                        role="alert"
                                        className="mt-2 text-body-sm text-danger"
                                    >
                                        {platform.error}
                                    </p>
                                )}
                            </div>
                        )}

                        {fields.has("achievements") && (
                            <div>
                                <div className="mb-2 flex items-baseline justify-between gap-3">
                                    <span className="text-label text-content-muted">
                                        Achievements
                                    </span>
                                    {progress !== null && (
                                        <span
                                            className={cn(
                                                "text-label-sm",
                                                completionTone(progress).text
                                            )}
                                        >
                                            {formatPercent(progress)} ·{" "}
                                            {draft.achievementsCompleted} of{" "}
                                            {draft.achievementsTotal}
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-2.5">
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
                                        className="w-22"
                                    />
                                    <span className="font-mono text-[13px] text-content-muted">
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
                                        className="w-22"
                                    />
                                    <Progress
                                        size="lg"
                                        value={progress ?? 0}
                                        label="Achievements earned"
                                        className="flex-1"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default LogDetails;
