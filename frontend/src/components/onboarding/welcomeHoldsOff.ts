/** Pages left open to someone who hasn't finished the welcome: the join
 *  pages, which come before it, and the ones anybody must be able to read
 *  (the terms, privacy, setting a password, stopping an email). */
const LEFT_ALONE = [
    "/join",
    "/login",
    "/reset-password",
    "/terms",
    "/privacy",
    "/contact",
    "/unsubscribe",
    "/parents",
    "/welcome",
];

export const welcomeHoldsOff = (pathname: string): boolean =>
    LEFT_ALONE.some(
        (path) => pathname === path || pathname.startsWith(`${path}/`)
    );
