import {
  DATABASE_LIMIT_BYTES,
  DATABASE_WARN_AT,
  type AdminDatabaseSize,
} from "@playrates/shared";

const DAY_MS = 86_400_000;

/** How far back the growth is drawn. */
export const DATABASE_DAYS = 365;
/** How far back its pace is judged from. */
const PACE_DAYS = 30;
/** Fewer than this and one busy import would read as a trend. */
const ENOUGH_DAYS = 7;
/** Further off than this is a guess not worth a date. */
const FAR_OFF_DAYS = 730;

/** How full the database is, how fast it's filling and when it's full, from
 *  the size now and what was kept each day. */
export const toDatabaseSize = (
  bytes: number,
  days: { day: string; bytes: number }[],
  now: Date,
  limit = DATABASE_LIMIT_BYTES,
): AdminDatabaseSize => {
  const ago = (day: string) =>
    (now.getTime() - Date.parse(`${day}T00:00:00Z`)) / DAY_MS;
  const first = days.find((d) => ago(d.day) < PACE_DAYS + 1);
  const since = first ? ago(first.day) : 0;
  const perDay =
    first && since >= ENOUGH_DAYS
      ? Math.round((bytes - first.bytes) / since)
      : null;
  const left = perDay && perDay > 0 ? (limit - bytes) / perDay : null;
  return {
    bytes,
    limit,
    days,
    perDay,
    fullOn:
      left !== null && left <= FAR_OFF_DAYS
        ? new Date(now.getTime() + Math.max(0, left) * DAY_MS)
            .toISOString()
            .slice(0, 10)
        : null,
  };
};

/** The share in use, once it's enough to say so. */
export const databaseFull = (
  bytes: number,
  limit = DATABASE_LIMIT_BYTES,
): number | null =>
  bytes >= limit * DATABASE_WARN_AT[0] ? bytes / limit : null;
