import {
    DATABASE_WARN_AT,
    type AdminAttention,
    type AdminHealth,
} from "@playrates/shared";
import { threadPath } from "../../../components/community/paths";
import { relativeTime } from "../../../lib/format";
import { bucketDate } from "./adminFormat";
import {
    headline,
    systemStates,
    type SystemState,
} from "../health/healthState";

/** The admin sections that can be waiting on the admin. */
export type AttentionSection =
    "reports" | "feedback" | "health" | "announcements";

/** How many things wait in each section; nothing while it loads. */
export const attentionBySection = (
    attention: AdminAttention | undefined
): Record<AttentionSection, number> => ({
    reports: attention?.reports ?? 0,
    feedback: attention?.feedback ?? 0,
    health: (attention?.serverErrors ?? 0) + (attention?.clientErrors ?? 0),
    announcements: (attention?.patchNotes ?? 0) + (attention?.wrapped ? 1 : 0),
});

/** What a section's count stands for, for whoever can't see the badge. */
export const attentionWords = (section: AttentionSection, n: number) => {
    switch (section) {
        case "reports":
            return n === 1 ? "1 open report" : `${n} open reports`;
        case "feedback":
            return `${n} to read`;
        case "health":
            return n === 1
                ? "1 error in the last day"
                : `${n} errors in the last day`;
        case "announcements":
            return n === 1 ? "1 thing to send" : `${n} things to send`;
    }
};

/** One thing on the overview that wants the admin. */
export interface NeedsYouItem {
    key: AttentionSection | "systems" | "wrapped" | "database" | "threads";
    /** How many, set beside the words; none for a system's state. */
    count?: number;
    text: string;
    detail?: string;
    /** Where it's dealt with. A system's state opens the health popup. */
    to?: string;
    /** What the row gathers, which it opens to show. */
    items?: { key: number; text: string; detail: string; to: string }[];
    /** For a system, how bad. */
    state?: Exclude<SystemState, "up">;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * What wants the admin, worst first: a system in trouble, the database
 * filling up, errors, reports, threads nobody has answered, feedback, then patch notes and the year's Wrapped to send. Empty when
 * nothing does. Errors are left out of the systems' state since they have a
 * row of their own.
 */
export const needsYou = (
    attention: AdminAttention | undefined,
    health: AdminHealth | undefined
): NeedsYouItem[] => {
    const items: NeedsYouItem[] = [];
    if (health) {
        const states = { ...systemStates(health), errors: "up" as const };
        const lead = headline(states);
        if (lead.state !== "up") {
            items.push({ key: "systems", text: lead.text, state: lead.state });
        }
    }
    if (!attention) return items;

    if (attention.databaseFull) {
        const fullOn = health?.database.size?.fullOn;
        items.push({
            key: "database",
            text: `The database is ${Math.floor(attention.databaseFull * 100)}% full`,
            detail: fullOn
                ? `Full around ${bucketDate(fullOn)} at this pace`
                : undefined,
            to: "/admin/health",
            state:
                attention.databaseFull >= DATABASE_WARN_AT[1] ? "down" : "slow",
        });
    }

    const { serverErrors: api, clientErrors: browsers } = attention;
    const errors = api + browsers;
    if (errors > 0) {
        items.push({
            key: "health",
            count: errors,
            text: `${plural(errors, "error", "errors")} in the last day`,
            detail:
                api > 0 && browsers > 0
                    ? `${api} from the API, ${browsers} in browsers`
                    : api > 0
                      ? "From the API"
                      : "In browsers",
            to: "/admin/health",
        });
    }
    if (attention.reports > 0) {
        items.push({
            key: "reports",
            count: attention.reports,
            text: plural(
                attention.reports,
                "report to look at",
                "reports to look at"
            ),
            to: "/admin/reports",
        });
    }
    const threads = attention.threads ?? [];
    if (threads.length > 0) {
        const count = attention.threadCount ?? threads.length;
        items.push({
            key: "threads",
            count,
            text: plural(
                count,
                "community post with no replies",
                "community posts with no replies"
            ),
            items: threads.map((t) => ({
                key: t.id,
                text: t.title,
                detail: `${t.author}, ${relativeTime(t.createdAt)}`,
                to: threadPath(t.id),
            })),
        });
    }
    if (attention.feedback) {
        items.push({
            key: "feedback",
            count: attention.feedback,
            text: plural(
                attention.feedback,
                "piece of feedback to read",
                "pieces of feedback to read"
            ),
            to: "/admin/feedback",
        });
    }
    if (attention.patchNotes > 0) {
        items.push({
            key: "announcements",
            count: attention.patchNotes,
            text: plural(
                attention.patchNotes,
                "patch notes entry to send",
                "patch notes entries to send"
            ),
            to: "/admin/announcements?view=patch-notes",
        });
    }
    // From 1 December until it's published, every year.
    if (attention.wrapped) {
        const { year, open } = attention.wrapped;
        items.push({
            key: "wrapped",
            text: `PlayRates Wrapped ${year} isn’t out yet`,
            detail: open
                ? "Only admins can see it until it’s published"
                : "It can be published from 10 December",
            to: "/admin/announcements?view=wrapped",
        });
    }
    return items;
};
