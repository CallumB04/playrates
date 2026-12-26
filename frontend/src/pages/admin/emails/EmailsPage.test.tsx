import { describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { AdminEmailMessage, EmailStats } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import EmailsPage from "./EmailsPage";

const API = "http://localhost:3000/api/v1";

const stats = (overrides: Partial<EmailStats> = {}): EmailStats => ({
    last24h: { sent: 80, capped: 6, failed: 0 },
    resend: { sent: 97, more: false, bounced: 2, complained: 1 },
    days: [{ day: "2026-11-10", sent: 80, capped: 6, failed: 0 }],
    kinds: [{ kind: "friend_request", sent: 80 }],
    broadcasts: { count: 1, recipients: 240 },
    newsSubscribers: 240,
    ...overrides,
});

const bounced: AdminEmailMessage = {
    id: 2,
    kind: "friend_request",
    subject: "ana sent you a friend request",
    to: "bo@example.test",
    member: { id: "u-bo", username: "bo", avatarUrl: null, accent: "teal" },
    status: "bounced",
    detail: "Mailbox full",
    sentAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
};

const delivered: AdminEmailMessage = {
    ...bounced,
    id: 1,
    kind: "welcome",
    subject: "Welcome to PlayRates",
    status: "delivered",
    detail: null,
};

/** The log's answers, and the filters each request asked for. */
const messages = (rows = [bounced, delivered]) => {
    const asked: URLSearchParams[] = [];
    server.use(
        http.get(`${API}/admin/email/messages`, ({ request }) => {
            const params = new URL(request.url).searchParams;
            asked.push(params);
            const group = params.get("group");
            return HttpResponse.json({
                data: group === "problems" ? [bounced] : rows,
                nextBefore: null,
            });
        })
    );
    return asked;
};

const open = (body: EmailStats) => {
    server.use(
        http.get(`${API}/admin/email/stats`, () => HttpResponse.json(body))
    );
    messages();
    renderWithProviders(<EmailsPage />);
};

describe("EmailsPage", () => {
    it("says when the cap held emails back, and what bounced", async () => {
        open(stats());

        expect(
            await screen.findByText("6 held back by the cap")
        ).toBeInTheDocument();
        expect(
            screen.getByText("80 from PlayRates, 17 account emails")
        ).toBeInTheDocument();
        expect(
            screen.getByText(/2 bounced · 1 marked as spam/)
        ).toBeInTheDocument();
    });

    /* The case that brought it up: 8 of PlayRates' own, an announcement
       to 20 news subscribers, and 3 account emails. */
    it("leaves a broadcast's emails out of the day's allowance, and says so", async () => {
        open(
            stats({
                last24h: { sent: 8, capped: 0, failed: 0 },
                resend: { sent: 31, more: false, bounced: 0, complained: 0 },
                broadcastsLast24h: 20,
            })
        );

        expect(
            await screen.findByText("8 from PlayRates, 3 account emails")
        ).toBeInTheDocument();
        expect(
            screen.getByText("Not counting 20 broadcast emails")
        ).toBeInTheDocument();
        expect(
            within(
                screen.getByRole("region", { name: "Resend, last 24 hours" })
            ).getByText("11")
        ).toBeInTheDocument();
    });

    it("says nothing of broadcasts when Resend couldn't be asked, having nothing to take them from", async () => {
        open(stats({ resend: null, broadcastsLast24h: 20 }));

        expect(
            await screen.findByText(/Resend couldn’t be asked/)
        ).toBeInTheDocument();
        expect(screen.queryByText(/broadcast emails/)).not.toBeInTheDocument();
    });

    it("keeps the month's sends and kinds behind a toggle", async () => {
        open(stats());

        const toggle = await screen.findByRole("button", {
            name: "The last 30 days",
        });
        expect(
            screen.queryByRole("region", { name: "What went out" })
        ).not.toBeInTheDocument();

        await userEvent.click(toggle);
        expect(
            within(
                screen.getByRole("region", { name: "What went out" })
            ).getByText("Friend requests")
        ).toBeInTheDocument();
        expect(screen.getByText(/80 sent, of/)).toBeInTheDocument();
    });

    it("counts by the log alone when Resend can't be asked", async () => {
        open(
            stats({ resend: null, last24h: { sent: 3, capped: 0, failed: 0 } })
        );

        expect(
            await screen.findByText(
                "Resend couldn’t be asked, so account emails aren’t counted."
            )
        ).toBeInTheDocument();
        expect(
            screen.getByText("None held back by the cap")
        ).toBeInTheDocument();
        expect(screen.queryByText(/bounced/)).not.toBeInTheDocument();
    });

    it("says who each email went to, and why one didn't arrive", async () => {
        open(stats());

        const row = await screen.findByRole("button", {
            name: /ana sent you a friend request to bo/,
        });
        expect(row).toHaveTextContent("Bounced");
        expect(screen.queryByText("Mailbox full")).not.toBeInTheDocument();

        await userEvent.click(row);
        expect(screen.getByText("bo@example.test")).toBeInTheDocument();
        expect(screen.getByText("Mailbox full")).toBeInTheDocument();
    });

    it("makes one row of the same email to many people", async () => {
        open(stats());
        messages(
            [1, 2, 3].map((id) => ({
                ...delivered,
                id,
                kind: "patch_notes",
                subject: "What’s new",
                status: id === 1 ? "bounced" : "delivered",
                member: { ...delivered.member!, username: `member${id}` },
            }))
        );
        const row = await screen.findByRole("button", {
            name: /What’s new to 3 people/,
        });
        expect(row).toHaveTextContent("2 delivered");
        expect(row).toHaveTextContent("1 bounced");

        await userEvent.click(row);
        expect(
            screen.getByRole("button", { name: /member2Delivered/ })
        ).toBeInTheDocument();
    });

    it("narrows the whole log to the problems", async () => {
        server.use(
            http.get(`${API}/admin/email/stats`, () =>
                HttpResponse.json(stats())
            )
        );
        const asked = messages();
        renderWithProviders(<EmailsPage />);

        await userEvent.click(
            await screen.findByRole("button", { name: "See all" })
        );
        const dialog = await screen.findByRole("dialog");
        expect(
            await within(dialog).findByText("Welcome to PlayRates")
        ).toBeInTheDocument();

        await userEvent.click(
            within(dialog).getByRole("button", { name: "What to show" })
        );
        await userEvent.click(
            await screen.findByRole("option", { name: "Problems" })
        );

        await waitFor(() =>
            expect(
                within(dialog).queryByText("Welcome to PlayRates")
            ).not.toBeInTheDocument()
        );
        expect(
            within(dialog).getByText("ana sent you a friend request")
        ).toBeInTheDocument();
        expect(asked.at(-1)?.get("group")).toBe("problems");
    });

    it("says so when nothing has gone out in 30 days", async () => {
        server.use(
            http.get(`${API}/admin/email/stats`, () =>
                HttpResponse.json(stats())
            )
        );
        messages([]);
        renderWithProviders(<EmailsPage />);

        expect(
            await screen.findByText(/Nothing in the last 30 days/)
        ).toBeInTheDocument();
    });
});
