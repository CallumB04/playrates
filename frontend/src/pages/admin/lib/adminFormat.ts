import type { AdminBucket } from "@playrates/shared";

const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
];

/** Bucket dates are UTC calendar days, so they are read as such rather than
 *  through the viewer's zone, which could move them a day. */
export const bucketLabel = (bucket: string, size: AdminBucket): string => {
    const [, month, day] = bucket.split("-").map(Number);
    const label = `${day} ${MONTHS[month! - 1]}`;
    return size === "week" ? `w/c ${label}` : label;
};

/** "14 April 2027", for a day far enough off to need its year. */
export const bucketDate = (day: string): string =>
    new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "long",
        year: "numeric",
    }).format(new Date(`${day}T00:00:00Z`));

const MB = 1024 * 1024;

/** "372 MB", or "0.6 MB" where a whole one would round it away. */
export const megabytes = (bytes: number): string => {
    const mb = bytes / MB;
    return `${mb.toLocaleString("en-GB", { maximumFractionDigits: Math.abs(mb) < 10 ? 1 : 0 })} MB`;
};

export const RANGE_LABELS = {
    "7d": "7 days",
    "30d": "30 days",
    "90d": "90 days",
    "12m": "12 months",
} as const;

/** 0.4567 → "46%". With nothing to divide it reads as a dash. */
export const share = (part: number, whole: number): string =>
    whole === 0 ? "–" : `${Math.round((part / whole) * 100)}%`;
