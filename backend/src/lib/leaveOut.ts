/** The most people a query leaves out by id, so the list stays well inside a
 *  URL. The service drops any beyond it from the page. */
const MOST_LEFT_OUT = 150;

/** These people as a PostgREST list, for `not in`; null for nobody. Ids are
 *  UUIDs, so they are safe inside the string. */
export const leaveOut = (people?: ReadonlySet<string>): string | null =>
  people?.size ? `(${[...people].slice(0, MOST_LEFT_OUT).join(",")})` : null;
