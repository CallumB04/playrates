import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { OnboardingList } from "@playrates/shared";
import GameCover from "../../../components/game/GameCover";
import { ImportFrameContext } from "../../../components/import/importFrame";
import type { ImportSource } from "../../../components/import/importSources";
import type { PopupProps } from "../../../components/ui/Popup";
import { formatCount, plural } from "../../../lib/format";
import { cn } from "../../../lib/cn";
import { Go, Step, Title } from "../components/Step";
import { TITLE_ID } from "../lib/stepContext";
import { useJourney } from "../lib/journeyContext";
import { useWelcomeShelf } from "../lib/useWelcomeShelf";

const SteamImport = lazy(
    () => import("../../../components/steam/SteamImportModal")
);
const SheetImport = lazy(
    () => import("../../../components/sheetImport/SheetImportModal")
);

/** An import's popup as a step of the welcome: the same thing, filling the
 *  screen, with the welcome's own Back in place of its close button. */
const ImportPage = ({
    onClose,
    title,
    titleId,
    blurb,
    footer,
    children,
}: PopupProps) => {
    const { guard } = useJourney();
    const back = useRef<(() => void) | null>(null);
    const [foot, setFoot] = useState<HTMLElement | null>(null);
    const frame = useMemo(() => ({ foot, back }), [foot]);
    useEffect(() => {
        // A stage back where there is one, then out of it.
        guard.current = () => (back.current ?? onClose)();
        return () => {
            guard.current = null;
        };
    }, [guard, onClose]);
    return (
        <ImportFrameContext value={frame}>
            <Step>
                <div
                    data-import-page
                    // On a wide screen the buttons follow it until it's too tall.
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain lg:flex-initial"
                >
                    <div className="mx-auto flex w-full max-w-[640px] flex-col px-4 pt-2 pb-4 lg:pt-6">
                        <div id={titleId}>
                            <Title lead={blurb || undefined}>{title}</Title>
                        </div>
                        <div className="mt-6">{children}</div>
                        {footer}
                    </div>
                </div>
                <footer
                    ref={setFoot}
                    className="mx-auto w-full max-w-[640px] shrink-0 px-4 pt-3 pb-[max(--spacing(5),env(safe-area-inset-bottom))] lg:pb-10"
                />
            </Step>
        </ImportFrameContext>
    );
};

const FAN = 5;

/** What came in, shown before they move on. */
const Landed = ({ games, list }: { games: number; list: OnboardingList }) => {
    const { finishImport } = useJourney();
    const mine = useWelcomeShelf(list);
    const other = useWelcomeShelf(list === "played" ? "backlog" : "played");
    const covers = [...mine.games, ...other.games].slice(0, FAN);
    const middle = (covers.length - 1) / 2;
    const heading = useRef<HTMLDivElement>(null);
    useEffect(() => {
        heading.current
            ?.querySelector<HTMLElement>(`#${TITLE_ID}`)
            ?.focus({ preventScroll: true });
    }, []);
    const go = <Go onClick={finishImport}>Continue</Go>;
    return (
        <Step foot={go}>
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-10 overflow-hidden px-4 lg:gap-12 lg:pb-20">
                <div aria-hidden className="flex h-44 items-center lg:h-60">
                    {covers.map(({ game }, i) => (
                        <span
                            key={game.id}
                            className={cn(
                                "w-[84px] lg:w-[150px]",
                                i > 0 && "-ml-6"
                            )}
                            style={{
                                transform: `rotate(${(i - middle) * 6}deg) translateY(${(i - middle) ** 2 * 7}px)`,
                            }}
                        >
                            <span
                                className="wlc-deal block"
                                style={{ "--i": i } as React.CSSProperties}
                            >
                                <GameCover
                                    coverUrl={game.coverUrl}
                                    title=""
                                    priority
                                    className="aspect-3/4 w-full rounded-md shadow-lifted"
                                />
                            </span>
                        </span>
                    ))}
                </div>
                <div ref={heading} className="text-center">
                    <Title>
                        {games > 0
                            ? `${formatCount(games)} ${plural(games, "game")} added`
                            : "You’re all caught up"}
                    </Title>
                </div>
                <div className="hidden w-[280px] lg:block">{go}</div>
            </div>
        </Step>
    );
};

/** Bringing games in from somewhere else, without leaving the welcome. */
const ImportStep = ({
    source,
    list,
}: {
    source: ImportSource;
    list: OnboardingList;
}) => {
    const { closeImport } = useJourney();
    const [landed, setLanded] = useState<number | null>(null);
    if (landed !== null) return <Landed games={landed} list={list} />;
    return (
        <Suspense fallback={null}>
            {source === "steam" ? (
                <SteamImport
                    frame={ImportPage}
                    first={list === "backlog" ? "backlog" : undefined}
                    onImported={setLanded}
                    onClose={closeImport}
                />
            ) : (
                <SheetImport
                    frame={ImportPage}
                    onImported={setLanded}
                    onClose={closeImport}
                />
            )}
        </Suspense>
    );
};

export default ImportStep;
