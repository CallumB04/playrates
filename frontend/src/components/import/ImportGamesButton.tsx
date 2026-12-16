import { lazy, Suspense, useState, type ReactNode } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useSteamAvailable } from "../steam/useSteamAvailable";
import type { ImportSource } from "./importSources";

const ImportChooser = lazy(() => import("./ImportChooser"));
const SteamImportModal = lazy(() => import("../steam/SteamImportModal"));
const SheetImportModal = lazy(() => import("../sheetImport/SheetImportModal"));

/** Steam's import, with the Steam link from the member's profile filled
 *  in. Read here, once it opens, as the button shows signed out too. */
const SteamOpened = ({ onClose }: { onClose: () => void }) => {
    const { user } = useAuth();
    return (
        <SteamImportModal
            initialProfile={user?.about.steam ?? ""}
            onClose={onClose}
        />
    );
};

/**
 * Opens the imports from whatever control is passed in: a choice of where
 * from, or straight into the one there is. Steam is offered only where
 * it's switched on.
 */
const ImportGamesButton = ({
    children,
}: {
    children: (open: () => void) => ReactNode;
}) => {
    const steam = useSteamAvailable();
    const [open, setOpen] = useState<ImportSource | "choose" | null>(null);
    const sources: ImportSource[] = steam ? ["steam", "sheet"] : ["sheet"];
    const close = () => setOpen(null);

    return (
        <>
            {children(() =>
                setOpen(sources.length > 1 ? "choose" : sources[0]!)
            )}
            <Suspense fallback={null}>
                {open === "choose" && (
                    <ImportChooser
                        sources={sources}
                        onPick={setOpen}
                        onClose={close}
                    />
                )}
                {open === "steam" && <SteamOpened onClose={close} />}
                {open === "sheet" && <SheetImportModal onClose={close} />}
            </Suspense>
        </>
    );
};

export default ImportGamesButton;
