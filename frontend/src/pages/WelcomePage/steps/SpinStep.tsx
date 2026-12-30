import { useEffect, useMemo, useRef, useState } from "react";
import type { PickCandidate } from "@playrates/shared";
import SpinStage from "../../../components/pickNext/SpinStage";
import { useNotify } from "../../../contexts/NotificationContext";
import { saveErrorMessage } from "../../../lib/saveErrors";
import { Step } from "../components/Step";
import { TITLE_ID } from "../lib/stepContext";
import { useJourney, type PickedGame } from "../lib/journeyContext";
import { useWelcomeShelf } from "../lib/useWelcomeShelf";

const toCandidate = ({ logId, game }: PickedGame): PickCandidate => ({
    game,
    hype: null,
    backlogLogId: logId,
    sources: [{ kind: "backlog" }],
});

/** Their new backlog, spun for one to start with. */
const SpinStep = () => {
    const { next } = useJourney();
    const shelf = useWelcomeShelf("backlog");
    const notify = useNotify();
    const [saving, setSaving] = useState(false);
    const [ground, setGround] = useState<HTMLElement | null>(null);
    // Settled once, as playing one takes it off the backlog.
    const [games, setGames] = useState<PickedGame[] | null>(null);
    if (games === null && !shelf.loading && !shelf.fetching) {
        setGames(shelf.games);
    }

    const passed = useRef(false);
    useEffect(() => {
        if (games?.length !== 0 || passed.current) return;
        passed.current = true;
        next("pass");
    }, [games, next]);

    const candidates = useMemo(() => (games ?? []).map(toCandidate), [games]);
    if (candidates.length === 0) return <Step>{null}</Step>;

    const play = async (candidate: PickCandidate) => {
        const picked = games?.find((g) => g.game.id === candidate.game.id);
        if (!picked) return;
        setSaving(true);
        try {
            await shelf.play(picked.logId);
            next();
        } catch (error) {
            notify(
                saveErrorMessage(error, "That didn’t save. Try again."),
                "error"
            );
        } finally {
            setSaving(false);
        }
    };
    return (
        <Step
            ground={<div ref={setGround} className="absolute inset-0 -z-10" />}
        >
            <SpinStage
                ground={ground}
                candidates={candidates}
                onPlay={(candidate) => void play(candidate)}
                saving={saving}
                size="page"
                headingId={TITLE_ID}
                heading="Let us pick your next game"
            />
        </Step>
    );
};

export default SpinStep;
