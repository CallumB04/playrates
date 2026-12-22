import { useId, type ComponentType, type SVGProps } from "react";
import { ChevronRight, FileSpreadsheet } from "lucide-react";
import { SiSteam } from "@icons-pack/react-simple-icons";
import Popup from "../ui/Popup";
import type { ImportSource } from "./importSources";

type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

const SOURCES: Record<
    ImportSource,
    { name: string; line: string; icon: Icon }
> = {
    steam: {
        name: "Steam",
        line: "Your library and hours played, from your Steam profile.",
        icon: SiSteam,
    },
    sheet: {
        name: "Spreadsheet",
        line: "A CSV or Excel file, from your own list or another tracker.",
        icon: FileSpreadsheet,
    },
};

/** Where the games are coming from, before the import for it opens. */
const ImportChooser = ({
    sources,
    onPick,
    onClose,
}: {
    sources: ImportSource[];
    onPick: (source: ImportSource) => void;
    onClose: () => void;
}) => {
    const titleId = useId();
    return (
        <Popup
            onClose={onClose}
            titleId={titleId}
            width="w-full sm:max-w-lg"
            title="Import games"
            blurb={
                <p>
                    Bring in games you’ve tracked somewhere else. You’ll see
                    them all before anything is added.
                </p>
            }
        >
            <ul className="flex flex-col gap-2 pt-1">
                {sources.map((source) => {
                    const { name, line, icon: Icon } = SOURCES[source];
                    return (
                        <li key={source}>
                            <button
                                type="button"
                                onClick={() => onPick(source)}
                                className="group flex w-full cursor-pointer items-center gap-4 rounded-md border border-subtle bg-surface-raised/40 p-4 text-left lift hover:border-strong hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                            >
                                <span className="grid size-11 shrink-0 place-items-center rounded-sm border border-subtle bg-surface-sunken text-content">
                                    <Icon size={20} aria-hidden />
                                </span>
                                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                                    <span className="text-body font-medium text-content">
                                        {name}
                                    </span>
                                    <span className="text-label-sm text-content-muted">
                                        {line}
                                    </span>
                                </span>
                                <ChevronRight
                                    size={18}
                                    aria-hidden
                                    className="shrink-0 text-content-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-content"
                                />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </Popup>
    );
};

export default ImportChooser;
