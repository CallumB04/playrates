/** Whether a nav link points at where we already are. NavLink matches on
 *  pathname only, and some links carry a query string that matters. */
export const isCurrent = (
    to: string,
    exact: boolean,
    pathname: string,
    search: string
): boolean => {
    const [path, query] = to.split("?");

    // A genre's page is part of the library, at an address of its own.
    const at = pathname.startsWith("/games/genre/") ? "/library" : pathname;
    const pathMatches = exact
        ? at === path
        : at === path || at.startsWith(`${path}/`);
    if (!pathMatches) return false;
    if (!query) return true;

    const wanted = new URLSearchParams(query);
    const actual = new URLSearchParams(search);
    return [...wanted].every(([key, value]) => actual.get(key) === value);
};
