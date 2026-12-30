import { useParams } from "react-router-dom";
import { genreLabel, hubTrail, hubWords, type Hub } from "@playrates/shared";
import LoadFailed from "../../components/ui/LoadFailed";
import { useGenres } from "../../hooks/queries/useGames";
import SliceMeta from "../HubPage/components/SliceMeta";
import NotFoundPage from "../NotFoundPage";
import LibraryView from "./components/LibraryView";

/** One genre's games, with the library's own search and filters. */
const GenrePage = () => {
    const { slug = "" } = useParams();
    const { data: genres, isError, refetch } = useGenres();
    const known = genres?.find((genre) => genre.slug === slug);
    if (genres && !known) return <NotFoundPage />;

    // Most are named before the list arrives, so the title is there at once.
    const name = genreLabel(slug, known?.name);
    if (!name)
        return isError ? (
            <LoadFailed
                title="These games didn’t load"
                onRetry={() => void refetch()}
            />
        ) : (
            <div aria-busy className="min-h-[60dvh]" />
        );

    const hub: Extract<Hub, { kind: "genre" }> = { kind: "genre", slug, name };
    return (
        <>
            <SliceMeta hub={hub} />
            <LibraryView
                title={hubWords(hub).heading}
                trail={hubTrail(hub)}
                genre={slug}
            />
        </>
    );
};

export default GenrePage;
