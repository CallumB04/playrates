import { useNotify } from "../../../contexts/NotificationContext";
import {
    useLogMutations,
    useMyGameLogIds,
} from "../../../hooks/queries/useGameLogs";
import { onPlayingMessage } from "../../../components/pickNext/pickCopy";
import { todayIsoDate } from "../../../lib/format";

/** Moves a game from your backlog to Playing, from today. Rejects when it
 *  doesn't save, having said so. */
export const useStartFromBacklog = () => {
    const { patch, create } = useLogMutations();
    const { data: logged } = useMyGameLogIds();
    const notify = useNotify();

    return async ({ id, title }: { id: number; title: string }) => {
        const waiting = logged
            ?.find((summary) => summary.gameId === id)
            ?.logs.find((log) => log.status === "backlog");
        const started = {
            status: "playing" as const,
            startDate: todayIsoDate(),
        };
        try {
            await (waiting
                ? patch.mutateAsync({ logId: waiting.id, input: started })
                : create.mutateAsync({ gameId: id, ...started }));
            notify(onPlayingMessage(title), "success");
        } catch (error) {
            notify("That didn’t work. Try again.", "error");
            throw error;
        }
    };
};
