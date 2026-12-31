import {
    DATABASE_WARN_AT,
    type AdminAttention,
    type AdminHealth,
} from "@playrates/shared";
import { threadPath } from "../../../components/community/paths";
import { plural, relativeTime } from "../../../lib/format";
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
    key:
        | AttentionSection
        | "systems"
        | "wrapped"
        | "database"
        | "threads"
        | `job-${number}`;
    /** How many, set beside the words; none for a system's state. */
    count?: number;
    text: string;
    /** Where it's dealt with. A system's state opens the health popup, and
     *  what a row gathers opens as a list. */
    to?: string;
    items?: { key: number; text: string; detail: string; to: string }[];
    /** For a system, how bad. */
    state?: Exclude<SystemState, "up">;
    /** A failed job's id, for one that can be dismissed. */
    dismiss?: number;
}

/**
 * What wants the admin, worst first: a system in trouble, the database
 * filling up, jobs that failed, errors, reports, feedback, threads nobody has answered, then
 * patch notes and the year's Wrapped to send. Only what can be done
 * something about today, a line each. Empty when nothing does. Errors are
 * left out of the systems' state since they have a line of their own.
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
            items.push({
                key: "systems",
                text: lead.short ?? lead.text.replace(/\.$/, ""),
                state: lead.state,
            });
        }
    }
    if (!attention) return items;

    if (attention.databaseFull) {
        items.push({
            key: "database",
            text: `Database ${Math.floor(attention.databaseFull * 100)}% full`,
            to: "/admin/health",
            state:
                attention.databaseFull >= DATABASE_WARN_AT[1] ? "down" : "slow",
        });
    }

    for (const { id, name } of attention.jobs ?? []) {
        items.push({
            key: `job-${id}`,
            text: `${name} failed`,
            to: "/admin/health",
            state: "down",
            dismiss: id,
        });
    }

    const counted = (
        key: NeedsYouItem["key"],
        count: number | undefined,
        text: string,
        to: string
    ) => {
        if (count) items.push({ key, count, text, to });
    };
    const errors = attention.serverErrors + attention.clientErrors;
    counted(
        "health",
        errors,
        `${plural(errors, "error")} in the last day`,
        "/admin/health"
    );
    counted(
        "reports",
        attention.reports,
        `${plural(attention.reports, "report")} to look at`,
        "/admin/reports"
    );
    counted(
        "feedback",
        attention.feedback,
        `${plural(attention.feedback ?? 0, "message")} of feedback`,
        "/admin/feedback"
    );
    const threads = attention.threads ?? [];
    if (threads.length > 0) {
        const count = attention.threadCount ?? threads.length;
        items.push({
            key: "threads",
            count,
            text: `${plural(count, "post")} with no replies`,
            items: threads.map((t) => ({
                key: t.id,
                text: t.title,
                detail: `${t.author}, ${relativeTime(t.createdAt)}`,
                to: threadPath(t.id),
            })),
        });
    }
    counted(
        "announcements",
        attention.patchNotes,
        "patch notes to send",
        "/admin/announcements?view=patch-notes"
    );
    // The tab counts it from 1 December; it can be published from the 10th.
    if (attention.wrapped?.open) {
        items.push({
            key: "wrapped",
            text: `Wrapped ${attention.wrapped.year} to publish`,
            to: "/admin/announcements?view=wrapped",
            state: "slow",
        });
    }
    return items;
};
