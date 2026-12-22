/** How many games fit on one page of the profile grid. */
export const getProfileGamesPerPage = (width: number): number => {
    if (width >= 1280) return 27;
    if (width >= 1024) return 21;
    if (width >= 768) return 28;
    return 24;
};
