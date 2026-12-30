const ERROR_PARAMS = ["error", "error_code", "error_description"];

export interface AuthRedirectError {
    /** The person backed out on the provider's page, rather than it failing. */
    cancelled: boolean;
    /** The same address with the error taken off, to put back in the bar. */
    cleanUrl: string;
}

/**
 * Reads the error a provider sign-in comes back with. Supabase puts it in
 * the query, the hash or both, and leaves it in the address bar, where a
 * reload or the next try would carry it along: so it's taken off each.
 */
export const readAuthRedirectError = (
    href: string
): AuthRedirectError | null => {
    const url = new URL(href);
    const hash = new URLSearchParams(url.hash.slice(1));
    const source = url.searchParams.has("error")
        ? url.searchParams
        : hash.has("error")
          ? hash
          : null;
    if (!source) return null;

    const cancelled = source.get("error") === "access_denied";
    for (const key of ERROR_PARAMS) url.searchParams.delete(key);
    if (hash.has("error")) {
        // "sb" is Supabase's own mark on what it sends back.
        for (const key of [...ERROR_PARAMS, "sb"]) hash.delete(key);
        url.hash = hash.toString();
    }

    return { cancelled, cleanUrl: url.toString() };
};
