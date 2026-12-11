import { describe, expect, it } from "vitest";
import { EMAIL_MESSAGE_STATUSES, type EmailStats } from "@playrates/shared";
import {
    accountEmails,
    dailyUsed,
    kindLabel,
    limitTone,
    monthSent,
    statusMark,
} from "./emailStatsView";

const stats = (overrides: Partial<EmailStats> = {}): EmailStats => ({
    last24h: { sent: 10, capped: 0, failed: 0 },
    resend: { sent: 14, more: false, bounced: 0, complained: 0 },
    days: [
        { day: "2026-11-09", sent: 3, capped: 1, failed: 0 },
        { day: "2026-11-10", sent: 10, capped: 0, failed: 2 },
    ],
    kinds: [],
    broadcasts: { count: 0, recipients: 0 },
    newsSubscribers: 0,
    ...overrides,
});

describe("email stats, for the admin", () => {
    it("warns at 80% of a limit and alarms at 95%", () => {
        expect(limitTone(79, 100)).toBe("ok");
        expect(limitTone(80, 100)).toBe("warning");
        expect(limitTone(95, 100)).toBe("danger");
    });

    it("works out the account emails from Resend's count", () => {
        expect(accountEmails(stats())).toBe(4);
        expect(
            accountEmails(
                stats({
                    resend: { sent: 8, more: false, bounced: 0, complained: 0 },
                })
            )
        ).toBe(0);
        expect(accountEmails(stats({ resend: null }))).toBeNull();
    });

    /* A broadcast to 20 news subscribers is in Resend's 34, but not in
       what its daily allowance counts. */
    it("leaves broadcast emails out of the day and the account emails", () => {
        const broadcast = stats({
            resend: { sent: 34, more: false, bounced: 0, complained: 0 },
            broadcastsLast24h: 20,
        });
        expect(dailyUsed(broadcast)).toBe(14);
        expect(accountEmails(broadcast)).toBe(4);
    });

    it("measures the day by Resend, or by the log without it", () => {
        expect(dailyUsed(stats())).toBe(14);
        expect(dailyUsed(stats({ resend: null }))).toBe(10);
    });

    it("adds up the month, sent only", () => {
        expect(monthSent(stats())).toBe(13);
    });

    it("names the kinds, and shows an unknown one as it is", () => {
        expect(kindLabel("friend_request")).toBe("Friend requests");
        expect(kindLabel("something_new")).toBe("something_new");
    });

    it("words every status, a problem in red", () => {
        for (const status of EMAIL_MESSAGE_STATUSES) {
            expect(statusMark(status).label).not.toBe("");
        }
        expect(statusMark("delivered").className).toBe("text-success");
        expect(statusMark("bounced").className).toBe("text-danger");
        expect(statusMark("capped").label).toBe("Held back by the cap");
    });
});
