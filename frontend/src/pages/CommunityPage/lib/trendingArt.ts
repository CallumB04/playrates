import type { TrendingThread } from "@playrates/shared";
import {
    subjectArt,
    topicCover,
} from "../../../components/community/subjectArt";
import { isArtwork, type HeroGame } from "../../HomePage/lib/heroArt";

/** A trending thread's cover, and what it stands on: its game's wide art,
 *  soft where the game is rated 18 or it's a screenshot, whose menus and
 *  words would sit under the title, or the cover's own colours. Never
 *  nothing, even for a game with no pictures. */
export const trendingArt = (
    thread: Pick<TrendingThread, "id" | "subject">
): { cover: string; art: HeroGame } => {
    const cover = subjectArt(thread).cover || topicCover("general", thread.id);
    const game = thread.subject.kind === "game" ? thread.subject.game : null;
    return {
        cover,
        art: {
            // Below nought, clear of every game's.
            id: game?.id ?? -thread.id,
            title: "",
            coverUrl: cover,
            artworkUrl: game?.artworkUrl ?? null,
            artTone: game?.artTone,
            soft:
                game?.mature ||
                (!!game?.artworkUrl && !isArtwork(game.artworkUrl)),
        },
    };
};
