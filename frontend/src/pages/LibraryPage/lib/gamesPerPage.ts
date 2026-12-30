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

/** The library's own covers, in whole rows. */
export const LIBRARY_GRID =
    "grid grid-cols-3 gap-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7";

/** Six rows of three, then five of four, six or seven. */
export const getLibraryPageSize = (width: number): number => {
    if (width >= 1280) return 35;
    if (width >= 1024) return 30;
    if (width >= 768) return 20;
    return 18;
};
