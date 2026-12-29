/**
 * Tiles per page, quantised to four breakpoints. A count derived continuously
 * from the viewport would refetch on every frame of a window drag.
 */
export const getLibraryGamesPerPage = (width: number): number => {
    if (width >= 1280) return 28;
    if (width >= 1024) return 21;
    if (width >= 768) return 18;
    return 12;
};

/** The library's own covers: larger than a hub's, and whole rows of them. */
export const LIBRARY_GRID =
    "grid grid-cols-3 gap-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5";

/** Six rows of three, five of four, six of five. */
export const getLibraryPageSize = (width: number): number => {
    if (width >= 1024) return 30;
    if (width >= 768) return 20;
    return 18;
};
