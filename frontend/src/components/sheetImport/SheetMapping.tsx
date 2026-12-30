import { useEffect, useRef, useState } from "react";
import { Columns3, EyeOff, Gamepad2, Layers, Star } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { SHEET_MATCH_BATCH, type SheetMatch } from "@playrates/shared";
import { matchSheetTitles } from "../../api";
import { usePlatformSystems } from "../../hooks/queries/useGames";
import { formatCount } from "../../lib/format";
import { saveErrorMessage } from "../../lib/saveErrors";
import {
    FIELDS,
    STATUS_CHOICES,
    distinctValues,
    guessMapping,
    guessStatus,
    guessSystem,
    type Field as SheetField,
    type Mapping,
    type StatusChoice,
} from "../../lib/sheetImport/columns";
import type { Sheet } from "../../lib/sheetImport/parse";
import {
    readRows,
    startingDrafts,
    type Choices,
    type Draft,
} from "../../lib/sheetImport/rows";
import {
    COMMON_SCALES,
    ratingExamples,
    scaleOf,
    toRating,
} from "../../lib/sheetImport/values";
import { cn } from "../../lib/cn";
import { formatRating } from "../../lib/format";
import Button from "../ui/Button";
import Dropdown, { type DropdownOption } from "../ui/Dropdown";
import Field from "../ui/Field";
import Progress from "../ui/Progress";
import { NumberInput } from "../ui/Input";
import ImportActions from "../import/ImportActions";
import StepBar from "../journey/StepBar";
import { FIELD_LABELS, STATUS_LABELS, games } from "./sheetCopy";

/** Past this many distinct words, the rest take the fallback: a column of
 *  free text isn't a list of statuses. */
const WORDS_SHOWN = 30;

const LEAVE_OUT = "";

/** Each way of not bringing something in looks the same, and unlike the
 *  rest. */
const off = (label: string, hint: string): DropdownOption => ({
    value: LEAVE_OUT,
    label,
    hint,
    icon: EyeOff,
    off: true,
});

const fieldOptions: DropdownOption[] = [
    ...FIELDS.map((f) => ({ value: f, label: FIELD_LABELS[f] })),
    off("Leave out", "Not brought into PlayRates"),
];

const statusOptions: DropdownOption[] = STATUS_CHOICES.map((c) =>
    c === "skip"
        ? {
              ...off(STATUS_LABELS.skip, "These games aren’t imported"),
              value: c,
          }
        : { value: c, label: STATUS_LABELS[c] }
);

/** A scale as typed: a number above 0, or null while it isn't one. */
const readScale = (text: string): number | null => {
    const n = Number(text.replace(",", "."));
    return text.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

type MapStep = "columns" | "statuses" | "consoles" | "ratings";

const STEP_NAMES: Record<MapStep, string> = {
    columns: "Columns",
    statuses: "Status",
    consoles: "Consoles",
    ratings: "Ratings",
};

const STEP_ICONS = {
    columns: Columns3,
    statuses: Layers,
    consoles: Gamepad2,
    ratings: Star,
};

/** The column's first few values, to say what's in it. */
const sample = (sheet: Sheet, column: number) =>
    distinctValues(sheet.rows.slice(0, 20), column).slice(0, 3).join(", ");

/**
 * Which column is which, a step at a time: each column gets a field, then
 * each status word a shelf, each console word a console and the ratings a
 * scale, the last three only where the sheet has them. Guessed from the
 * names, changed here.
 */
const SheetMapping = ({
    sheet,
    name,
    hidden,
    onBack,
    onMatched,
}: {
    sheet: Sheet;
    name: string | null;
    hidden: boolean;
    onBack: () => void;
    onMatched: (drafts: Draft[]) => void;
}) => {
    const systems = usePlatformSystems().data ?? [];
    const [mapping, setMapping] = useState<Mapping>(() =>
        guessMapping(sheet.headers)
    );
    const column = (field: SheetField) => mapping.indexOf(field);
    // Null until they type, so it follows the guess if the rating column
    // changes.
    const [scaleText, setScaleText] = useState<string | null>(null);
    const [statuses, setStatuses] = useState<Record<string, StatusChoice>>({});
    const [consoles, setConsoles] = useState<Record<string, string | null>>({});
    const [fallback, setFallback] = useState<StatusChoice>("played");
    const [done, setDone] = useState(0);
    const [at, setAt] = useState(0);
    const headingRef = useRef<HTMLHeadingElement>(null);

    const wordsIn = (field: SheetField) =>
        column(field) < 0
            ? []
            : distinctValues(sheet.rows, column(field)).slice(0, WORDS_SHOWN);
    const statusWords = wordsIn("status");
    const consoleWords = wordsIn("platform");
    const ratings =
        column("rating") < 0
            ? []
            : sheet.rows.map((r) => r[column("rating")] ?? "");
    const guessedScale = scaleOf(ratings);
    const scaleTyped = scaleText ?? String(guessedScale);
    const scale = readScale(scaleTyped);

    const steps: MapStep[] = [
        "columns",
        "statuses",
        ...(consoleWords.length > 0 ? (["consoles"] as const) : []),
        ...(column("rating") >= 0 ? (["ratings"] as const) : []),
    ];
    const step = steps[Math.min(at, steps.length - 1)]!;
    const last = at >= steps.length - 1;

    // Each new step's heading takes focus, so it's read out and Tab
    // starts from the top of it.
    useEffect(() => {
        if (!hidden) headingRef.current?.focus();
    }, [at, hidden]);

    const choices: Choices = {
        scale: scale ?? guessedScale,
        statuses: Object.fromEntries(
            statusWords.map((w) => [w, statuses[w] ?? guessStatus(w)])
        ),
        systems: Object.fromEntries(
            consoleWords.map((w) => [
                w,
                w in consoles ? consoles[w]! : guessSystem(w, systems),
            ])
        ),
        fallback,
    };

    const setField = (index: number, field: SheetField | null) =>
        setMapping((current) =>
            current.map((f, i) =>
                i === index ? field : field && f === field ? null : f
            )
        );

    const match = useMutation({
        mutationFn: async () => {
            const rows = readRows(sheet, mapping, choices);
            const matches: SheetMatch[] = [];
            setDone(0);
            for (let i = 0; i < rows.length; i += SHEET_MATCH_BATCH) {
                const batch = rows.slice(i, i + SHEET_MATCH_BATCH);
                matches.push(
                    ...(await matchSheetTitles(batch.map((r) => r.title)))
                );
                setDone(Math.min(i + SHEET_MATCH_BATCH, rows.length));
            }
            return startingDrafts(rows, matches);
        },
        onSuccess: onMatched,
        // Said here, under the button, rather than in a toast over it.
        meta: { quiet: true },
    });

    const noTitle = column("title") < 0;
    const total = sheet.rows.length;

    const heading = {
        columns: "Which column is which?",
        statuses:
            statusWords.length > 0
                ? "Where does each status go?"
                : "Which shelf do they go on?",
        consoles: "Which console is which?",
        ratings: "What are your ratings out of?",
    }[step];

    const line = {
        columns: `${name ? `${name}, ` : ""}${games(total)}. We’ve guessed from the column names: fix any we got wrong, and leave out the ones you don’t need.`,
        statuses:
            statusWords.length > 0
                ? "Each word in your status column, and where those games go on PlayRates."
                : "Your sheet has no status column, so they all go in one place. You can move any of them later.",
        consoles: "Match each one to a console on PlayRates, or leave it off.",
        ratings:
            "Type the top score on your sheet, or pick a common one. We’ll turn each rating into a score out of 10.",
    }[step];

    return (
        <div hidden={hidden} className="flex flex-col gap-5 pt-2">
            <StepBar
                label="Setting up your import"
                steps={steps.map((s) => STEP_NAMES[s])}
                icons={steps.map((s) => STEP_ICONS[s])}
                done={at}
            />

            <div key={step} className="flex animate-swap-in flex-col gap-4">
                <div>
                    <h3
                        ref={headingRef}
                        tabIndex={-1}
                        className="text-body font-medium text-content outline-none"
                    >
                        {heading}
                    </h3>
                    <p className="mt-0.5 text-label-sm text-content-muted">
                        {line}
                    </p>
                </div>

                {step === "columns" && (
                    <>
                        <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                            {sheet.headers.map((header, i) => (
                                <Field
                                    key={`${header}-${i}`}
                                    label={header}
                                    help={
                                        // Struck through: none of this comes
                                        // across.
                                        <span
                                            className={
                                                mapping[i]
                                                    ? undefined
                                                    : "line-through"
                                            }
                                        >
                                            {sample(sheet, i) || "Empty"}
                                        </span>
                                    }
                                >
                                    {(a11y) => (
                                        <Dropdown
                                            {...a11y}
                                            options={fieldOptions}
                                            value={mapping[i] ?? LEAVE_OUT}
                                            onChange={(value) =>
                                                setField(
                                                    i,
                                                    (value ||
                                                        null) as SheetField | null
                                                )
                                            }
                                        />
                                    )}
                                </Field>
                            ))}
                        </div>
                        {noTitle && (
                            <p
                                role="alert"
                                className="text-body-sm text-danger"
                            >
                                Choose the column with your games’ names.
                            </p>
                        )}
                    </>
                )}

                {step === "statuses" && (
                    <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                        {statusWords.map((word) => (
                            <Field key={word} label={word}>
                                {(a11y) => (
                                    <Dropdown
                                        {...a11y}
                                        options={statusOptions}
                                        value={choices.statuses[word]}
                                        onChange={(value) =>
                                            setStatuses((s) => ({
                                                ...s,
                                                [word]: value as StatusChoice,
                                            }))
                                        }
                                    />
                                )}
                            </Field>
                        ))}
                        <Field
                            label={
                                statusWords.length > 0
                                    ? "Games with no status"
                                    : "All your games"
                            }
                        >
                            {(a11y) => (
                                <Dropdown
                                    {...a11y}
                                    options={statusOptions.filter(
                                        (o) =>
                                            o.value !== "skip" ||
                                            statusWords.length > 0
                                    )}
                                    value={fallback}
                                    onChange={(value) =>
                                        setFallback(value as StatusChoice)
                                    }
                                />
                            )}
                        </Field>
                    </div>
                )}

                {step === "consoles" && (
                    <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
                        {consoleWords.map((word) => (
                            <Field key={word} label={word}>
                                {(a11y) => (
                                    <Dropdown
                                        {...a11y}
                                        searchable
                                        options={[
                                            off(
                                                "Leave it off",
                                                "The game goes in with no console"
                                            ),
                                            ...systems.map((s) => ({
                                                value: s.slug,
                                                label: s.displayName,
                                            })),
                                        ]}
                                        value={
                                            choices.systems[word] ?? LEAVE_OUT
                                        }
                                        onChange={(value) =>
                                            setConsoles((c) => ({
                                                ...c,
                                                [word]: value || null,
                                            }))
                                        }
                                    />
                                )}
                            </Field>
                        ))}
                    </div>
                )}

                {step === "ratings" && (
                    <div className="grid gap-5 sm:grid-cols-2 sm:gap-6">
                        <div className="flex flex-col gap-4">
                            <Field
                                label="Your ratings are out of"
                                error={
                                    scale === null
                                        ? "Type a number above 0."
                                        : undefined
                                }
                            >
                                {(a11y) => (
                                    <NumberInput
                                        {...a11y}
                                        min={1}
                                        step="any"
                                        value={scaleTyped}
                                        onChange={(e) =>
                                            setScaleText(e.target.value)
                                        }
                                    />
                                )}
                            </Field>
                            <div
                                role="group"
                                aria-label="Common scales"
                                className="flex flex-col gap-2"
                            >
                                <p
                                    aria-hidden
                                    className="text-label-sm text-content-muted"
                                >
                                    Common scales
                                </p>
                                <div className="grid grid-cols-3 gap-2">
                                    {COMMON_SCALES.map((n) => (
                                        <Button
                                            key={n}
                                            variant="bare"
                                            aria-pressed={scale === n}
                                            onClick={() =>
                                                setScaleText(String(n))
                                            }
                                            // Picked as a page number is,
                                            // and no hover fill, which a
                                            // phone leaves on after a tap.
                                            className={cn(
                                                "font-mono tabular-nums",
                                                scale === n
                                                    ? "border-action-edge bg-action text-action-ink shadow-solid"
                                                    : "border-subtle bg-surface-raised text-content shadow-lip hover:-translate-y-px hover:border-strong"
                                            )}
                                        >
                                            {n}
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="rounded-md border border-subtle bg-surface-sunken p-4">
                            <p className="flex justify-between gap-3 border-b border-subtle pb-2 text-label-sm text-content-muted">
                                <span>On your sheet</span>
                                <span>On PlayRates</span>
                            </p>
                            <ul
                                aria-label="Your ratings on PlayRates"
                                className="divide-y divide-subtle"
                            >
                                {ratingExamples(ratings).map((raw) => {
                                    const rating =
                                        scale === null
                                            ? null
                                            : toRating(raw, scale);
                                    return (
                                        <li
                                            key={raw}
                                            className="flex items-baseline justify-between gap-3 py-2 font-mono text-body-sm tabular-nums"
                                        >
                                            <span className="truncate text-content-secondary">
                                                {raw}
                                            </span>
                                            <span className="shrink-0 text-content">
                                                {formatRating(rating)}
                                                <span className="text-content-muted">
                                                    /10
                                                </span>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    </div>
                )}
            </div>

            {!hidden && (
                <ImportActions
                    above={
                        <>
                            {match.isPending && (
                                <div
                                    className="flex flex-col gap-1.5"
                                    aria-live="polite"
                                >
                                    <p className="flex justify-between gap-3 text-label-sm">
                                        <span className="text-content-secondary">
                                            Finding your games
                                        </span>
                                        <span className="font-mono text-content-muted tabular-nums">
                                            {formatCount(done)}/
                                            {formatCount(total)}
                                        </span>
                                    </p>
                                    <Progress
                                        value={
                                            done > 0 ? done / total : undefined
                                        }
                                        label="Games found"
                                        size="sm"
                                    />
                                </div>
                            )}
                            {match.isError && (
                                <p
                                    role="alert"
                                    className="text-body-sm text-danger"
                                >
                                    {saveErrorMessage(
                                        match.error,
                                        "Finding your games stopped part way. Try again."
                                    )}
                                </p>
                            )}
                        </>
                    }
                    back={{
                        label: "Back",
                        onClick: () => (at === 0 ? onBack() : setAt(at - 1)),
                        disabled: match.isPending,
                    }}
                    go={{
                        label: !last
                            ? "Next"
                            : match.isPending
                              ? "Finding…"
                              : "Find my games",
                        onClick: () => (last ? match.mutate() : setAt(at + 1)),
                        disabled:
                            noTitle ||
                            match.isPending ||
                            (step === "ratings" && scale === null),
                    }}
                />
            )}
        </div>
    );
};

export default SheetMapping;
