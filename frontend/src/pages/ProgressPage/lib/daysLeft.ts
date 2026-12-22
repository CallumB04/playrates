/** Whole days until a period ends, never fewer than one while it's shown. */
export const daysLeft = (end: string, now = Date.now()): number =>
    Math.max(1, Math.ceil((Date.parse(end) - now) / 86_400_000));
