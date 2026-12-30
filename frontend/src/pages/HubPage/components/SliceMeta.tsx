import { hubFilters, hubWords, type Hub } from "@playrates/shared";
import { useGames } from "../../../hooks/queries/useGames";
import { usePageMeta } from "../../../hooks/usePageMeta";

/** The head for a slice of the library, naming the first games it lists
 *  as the server's does. */
const SliceMeta = ({ hub }: { hub: Exclude<Hub, { kind: "similar" }> }) => {
    const { data } = useGames({ ...hubFilters(hub), page: 1, limit: 3 });
    const words = hubWords(
        hub,
        data?.data.map((game) => game.title)
    );
    usePageMeta({ title: words.title, description: words.description });
    return null;
};

export default SliceMeta;
