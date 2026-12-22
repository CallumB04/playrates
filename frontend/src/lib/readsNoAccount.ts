const PATHS = new Set([
    "/privacy",
    "/terms",
    "/contact",
    "/parents",
    "/unsubscribe",
    // These need the session at most, and send a signed-in member on.
    "/reset-password",
    "/join",
    "/login",
]);

/** Pages that are the same whether or not your profile has loaded. */
export const readsNoAccount = (pathname: string): boolean =>
    PATHS.has(pathname.replace(/\/+$/, ""));
