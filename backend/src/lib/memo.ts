/** How long the last good answer stands in before it’s asked for again. */
const STALE_MS = 30_000;
/**
 * The last answer `load` gave, for `ttlMs`, then a fresh one. Per instance:
 * for small lists that change about never (genres, platforms), where a
 * stale minute costs nothing and a database round trip on every page
 * costs something. A failed load isn't kept: the answer before it is given
 * again for a little while, if there was one, as the database is slowest
 * just when it's asked the most.
 */
export const memoFor = <T>(ttlMs: number, load: () => Promise<T>) => {
  let cached: { value: Promise<T>; until: number } | null = null;
  let last: { value: T } | null = null;
  return (): Promise<T> => {
    if (cached && Date.now() < cached.until) return cached.value;
    const value = load().then(
      (fresh) => {
        last = { value: fresh };
        return fresh;
      },
      (error: unknown) => {
        if (!last) {
          cached = null;
          throw error;
        }
        if (cached) cached.until = Date.now() + Math.min(ttlMs, STALE_MS);
        return last.value;
      },
    );
    cached = { value, until: Date.now() + ttlMs };
    return value;
  };
};
