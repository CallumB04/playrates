import {
    useId,
    useRef,
    useState,
    type ComponentType,
    type DragEvent,
} from "react";
import { FileSpreadsheet } from "lucide-react";
import type { Sheet } from "../../lib/sheetImport/parse";
import { readSheetFile, SHEET_ACCEPT } from "../../lib/sheetImport/readFile";
import type { Draft } from "../../lib/sheetImport/rows";
import { cn } from "../../lib/cn";
import ImportFoot from "../import/ImportFoot";
import Button from "../ui/Button";
import ConfirmPopup from "../ui/ConfirmPopup";
import Popup, { type PopupProps } from "../ui/Popup";
import SheetMapping from "./SheetMapping";
import SheetReview from "./SheetReview";
import { FILE_PROBLEMS, sheetProblem } from "./sheetCopy";

type Step =
    | { kind: "pick" }
    | { kind: "map"; sheet: Sheet; name: string | null }
    | { kind: "review"; sheet: Sheet; name: string | null; drafts: Draft[] };

/**
 * Bring in a spreadsheet of games: pick it, say which column is which,
 * check the matches, add them. The file is read here, on the member's
 * device; only the names and the games they choose are sent.
 */
const SheetImportModal = ({
    onClose,
    frame: Frame = Popup,
    onImported,
}: {
    onClose: () => void;
    /** What it stands in: a popup, or the welcome's whole screen. */
    frame?: ComponentType<PopupProps>;
    /** For whoever shows the games landing itself, in place of a toast. */
    onImported?: (games: number) => void;
}) => {
    const titleId = useId();
    const [step, setStep] = useState<Step>({ kind: "pick" });
    const [problem, setProblem] = useState<string | null>(null);
    const [reading, setReading] = useState(false);
    const field = useRef<HTMLInputElement>(null);
    const [dragging, setDragging] = useState(false);
    const [confirming, setConfirming] = useState(false);

    const busy = step.kind !== "pick";
    const requestClose = () => (busy ? setConfirming(true) : onClose());

    const read = async (file: File | undefined) => {
        if (!file) return;
        setReading(true);
        const result = await readSheetFile(file);
        setReading(false);
        const wrong =
            "problem" in result
                ? FILE_PROBLEMS[result.problem]
                : sheetProblem(result.sheet);
        setProblem(wrong);
        if (!wrong && "sheet" in result)
            setStep({ kind: "map", sheet: result.sheet, name: file.name });
    };

    const onDrop = (event: DragEvent) => {
        event.preventDefault();
        setDragging(false);
        void read(event.dataTransfer.files[0]);
    };

    const title =
        step.kind === "review" ? "Check your games" : "Import a spreadsheet";

    return (
        <>
            <Frame
                onClose={requestClose}
                canClose={() => {
                    if (busy) setConfirming(true);
                    return !busy;
                }}
                titleId={titleId}
                width="w-full sm:max-w-2xl"
                title={title}
                blurb={
                    step.kind === "pick" && (
                        <p>
                            Choose a CSV or Excel file of your games. It’s read
                            on your device; only the games you pick are sent.
                        </p>
                    )
                }
            >
                {step.kind === "pick" && (
                    <div className="flex flex-col gap-3 pt-1">
                        <label
                            onDragOver={(event) => {
                                event.preventDefault();
                                setDragging(true);
                            }}
                            onDragLeave={() => setDragging(false)}
                            onDrop={onDrop}
                            className={cn(
                                "flex cursor-pointer flex-col items-center gap-3 rounded-md border border-dashed px-6 py-10 text-center lift",
                                "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand",
                                dragging
                                    ? "border-brand bg-brand-subtle"
                                    : "border-strong hover:border-brand/60 hover:bg-surface-hover"
                            )}
                        >
                            <span className="grid size-12 place-items-center rounded-md bg-brand-subtle text-brand-text">
                                <FileSpreadsheet size={22} aria-hidden />
                            </span>
                            <span className="flex flex-col gap-1">
                                {/* On a phone filling the screen, the
                                    button at its foot says it. */}
                                <span className="text-body font-medium text-content in-data-import-page:max-lg:hidden">
                                    {reading ? "Reading…" : "Choose a file"}
                                    <span className="max-sm:hidden">
                                        {reading ? "" : " or drop it here"}
                                    </span>
                                </span>
                                <span className="text-label-sm text-content-muted">
                                    CSV or Excel (.xlsx)
                                </span>
                            </span>
                            <input
                                ref={field}
                                type="file"
                                aria-label="Choose a file"
                                accept={SHEET_ACCEPT}
                                disabled={reading}
                                aria-invalid={problem ? true : undefined}
                                onChange={(event) => {
                                    void read(event.target.files?.[0]);
                                    // The same file again, after fixing it,
                                    // is still a change.
                                    event.target.value = "";
                                }}
                                className="sr-only"
                            />
                        </label>
                        {problem ? (
                            <p
                                role="alert"
                                className="text-body-sm text-danger"
                            >
                                {problem}
                            </p>
                        ) : (
                            <p className="text-label-sm text-content-muted">
                                A file exported from another game tracker works
                                too.
                            </p>
                        )}
                        <ImportFoot>
                            <Button
                                size="lg"
                                onClick={() => field.current?.click()}
                                disabled={reading}
                                className="min-h-13 w-full lg:hidden"
                            >
                                {reading ? "Reading…" : "Choose a file"}
                            </Button>
                        </ImportFoot>
                    </div>
                )}
                {/* Kept, hidden, under the review, so Back finds every
                    choice as it was left. */}
                {step.kind !== "pick" && (
                    <SheetMapping
                        sheet={step.sheet}
                        name={step.name}
                        hidden={step.kind === "review"}
                        onBack={() => setStep({ kind: "pick" })}
                        onMatched={(drafts) =>
                            setStep({ ...step, kind: "review", drafts })
                        }
                    />
                )}
                {step.kind === "review" && (
                    <SheetReview
                        drafts={step.drafts}
                        onBack={() =>
                            setStep({
                                kind: "map",
                                sheet: step.sheet,
                                name: step.name,
                            })
                        }
                        onDone={onClose}
                        onImported={onImported}
                    />
                )}
            </Frame>
            {confirming && (
                <ConfirmPopup
                    title="Stop importing?"
                    body="Nothing’s been added yet, and what you’ve chosen here will be lost."
                    confirmLabel="Stop"
                    cancelLabel="Keep editing"
                    onConfirm={onClose}
                    onClose={() => setConfirming(false)}
                />
            )}
        </>
    );
};

export default SheetImportModal;
