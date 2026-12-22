import { lazy, Suspense, useState, type ReactNode } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSteamAvailable } from "../steam/useSteamAvailable";
import type { ImportSource } from "./importSources";

const ImportChooser = lazy(() => import("./ImportChooser"));
const SteamImportModal = lazy(() => import("../steam/SteamImportModal"));
const SheetImportModal = lazy(() => import("../sheetImport/SheetImportModal"));

/** Steam's import, with the Steam link from the member's profile filled
 *  in. Read here, once it opens, as the button shows signed out too. */
const SteamOpened = ({
    available,
    onClose,
    onSheet,
}: {
    available: boolean;
    onClose: () => void;
    onSheet: () => void;
}) => {
    const { user } = useAuth();
    return (
        <SteamImportModal
            initialProfile={user?.about.steam ?? ""}
            available={available}
            onClose={onClose}
            onSheet={onSheet}
        />
    );
};

/**
 * Opens the imports from whatever control is passed in, starting from a
 * choice of where from. Steam is offered even where it's switched off, so
 * people know it exists; its popup then says so and points to the sheet.
 */
const ImportGamesButton = ({
    children,
}: {
    children: (open: () => void) => ReactNode;
}) => {
    const steam = useSteamAvailable();
    const [open, setOpen] = useState<ImportSource | "choose" | null>(null);
    const sources: ImportSource[] = ["steam", "sheet"];
    const close = () => setOpen(null);

    return (
        <>
            {children(() => setOpen("choose"))}
            <Suspense fallback={null}>
                {open === "choose" && (
                    <ImportChooser
                        sources={sources}
                        onPick={setOpen}
                        onClose={close}
                    />
                )}
                {open === "steam" && (
                    <SteamOpened
                        available={steam}
                        onClose={close}
                        onSheet={() => setOpen("sheet")}
                    />
                )}
                {open === "sheet" && <SheetImportModal onClose={close} />}
            </Suspense>
        </>
    );
};

export default ImportGamesButton;
