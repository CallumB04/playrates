import type { AdminActivityRun } from "@playrates/shared";
import { threadPath } from "../../../components/community/paths";
import { formatCount, formatCountOf } from "../../../lib/format";
import {
    activitySummary,
    logVerb,
    type ActivitySummary,
} from "./activityPresentation";

/** One line for all of a run: "kestrel finished 14 games". */
export const runSummary = (run: AdminActivityRun): ActivitySummary => {
    const { latest, count: n } = run;
    const d = latest.data;
    const { who } = activitySummary(latest);
    const of = (one: string, many?: string) => formatCountOf(n, one, many);
    const text = (value: unknown, fallback: string) =>
        typeof value === "string" && value !== "" ? value : fallback;

    const line = (
        action: string,
        target: string | null = null,
        after: string | null = null,
        href: string | null = null
    ): ActivitySummary => ({ who, action, target, after, href, rating: null });

    const thread = (action: string) =>
        line(
            action,
            text(d.threadTitle, "a thread"),
            null,
            typeof d.threadId === "number" ? threadPath(d.threadId) : null
        );

    switch (latest.kind) {
        case "profile_updated":
            return line("changed their profile", of("time"));
        case "email_prefs_changed":
            return line("changed which emails they get", of("time"));

        case "log_added": {
            const verb = logVerb(d);
            return verb === "added to their backlog"
                ? line("added", of("game"), "to their backlog")
                : line(verb, of("game"));
        }
        case "log_updated":
            return line("changed their logs", of("time"));
        case "log_removed":
            return line("took", of("game"), "off their shelves");

        case "review_posted":
            return line("wrote", of("review"));
        case "review_edited":
            return line("edited their reviews", of("time"));
        case "review_removed":
            return line("deleted", of("review"));
        case "review_upvoted":
            return line("reacted to", of("review"));

        case "thread_created":
            return line("started", of("thread"));
        case "thread_removed":
            return line("lost", of("thread"));
        case "message_posted":
            return thread(`posted ${of("message")} in`);
        case "message_edited":
            return thread(`edited messages ${of("time")} in`);
        case "message_deleted":
            return thread(`deleted ${of("message")} in`);
        case "message_upvoted":
            return thread(`reacted to ${of("message")} in`);

        case "list_created":
            return line("made", of("list"));
        case "list_updated":
            return line("edited their lists", of("time"));
        case "list_deleted":
            return line("deleted", of("list"));
        case "list_game_added":
            return line("added", of("game"), `to ${text(d.name, "a list")}`);
        case "list_game_removed":
            return line("took", of("game"), `off ${text(d.name, "a list")}`);
        case "list_loved":
            return line("loved", of("list"));

        case "g25_picked":
            return line("made", of("pick"), "in their Gaming 25");
        case "g25_unpicked":
            return line("cleared", of("pick"), "from their Gaming 25");
        case "g25_loved":
            return line("loved", of("Gaming 25"));

        case "award_picked":
            return line(
                "made",
                of("pick"),
                `in ${text(d.event, "the awards")}`
            );
        case "reveal_hyped":
            return line(
                "got hyped for",
                of("reveal"),
                `at ${text(d.event, "a showcase")}`
            );

        case "wrapped_opened":
            return line("opened", of("Wrapped"));
        case "pick_used":
            return line("used the game picker", of("time"));
        case "import_finished":
            return line("finished", of("import"));
        case "game_requested":
            return line("asked for", of("game"));

        case "level_up":
            return line(
                "went up",
                of("level"),
                typeof d.level === "number"
                    ? `to level ${formatCount(d.level)}`
                    : null
            );
        case "badge_earned":
            return line("earned", of("badge"));
        case "task_done":
            return line("did", of("task"));
        case "task_swapped":
            return line("swapped out", of("task"));

        case "item_bought":
            return line("bought", of("thing"), "from the shop");
        case "background_bought":
            return line("got", of("background"));
        case "gift_sent":
            return line("sent", of("gift"));
        case "tokens_granted":
            return line("was given tokens", of("time"));

        case "friend_requested":
            return line("asked", of("person", "people"), "to be friends");
        case "friend_accepted":
            return line("made", of("friend"));
        case "friend_removed":
            return line(
                "removed",
                of("friend or request", "friends or requests")
            );
        case "referral_active":
            return line("was paid for inviting", of("person", "people"));

        case "report_filed":
            return line("made", of("report"));
        case "report_resolved":
            return line("handled", of("report"));
        case "member_blocked":
            return line("blocked", of("member"));
        case "announcement_sent":
            return line("sent", of("announcement"));
        case "announcement_emailed":
            return line("emailed", of("announcement"));
        case "announcement_retracted":
            return line("took back", of("announcement"));

        default:
            return line(latest.kind.replace(/_/g, " "), of("time"));
    }
};
