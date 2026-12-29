import { Navigate, useLocation } from "react-router-dom";
import { FIXED_PAGES, hubPath } from "@playrates/shared";
import { usePageMeta } from "../../hooks/usePageMeta";
import { readList } from "../../lib/listParam";
import LibraryView from "./components/LibraryView";

const LibraryPage = () => {
    usePageMeta({
        title: "Library",
        // The server's words for the page, so the two agree.
        description: FIXED_PAGES["/library"]?.description,
    });

    // One genre was a filter here before it had a page of its own.
    const params = new URLSearchParams(useLocation().search);
    const [genre, ...others] = readList(params, "genre");
    if (genre && others.length === 0) {
        params.delete("genre");
        const pathname = hubPath({ kind: "genre", slug: genre, name: "" });
        return <Navigate to={{ pathname, search: `${params}` }} replace />;
    }
    return <LibraryView title="Library" />;
};

export default LibraryPage;
