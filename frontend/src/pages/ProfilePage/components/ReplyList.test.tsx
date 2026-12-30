import { http, HttpResponse } from "msw";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { MemberReply } from "@playrates/shared";
import { renderWithProviders } from "../../../test/renderWithProviders";
import { API_BASE, paginated } from "../../../test/msw/handlers";
import { server } from "../../../test/msw/server";
import ReplyList from "./ReplyList";

const reply = (over: Partial<MemberReply>): MemberReply => ({
    id: 7,
    thread: {
        id: 3,
        title: "Best ending?",
        subject: { kind: "topic", topic: "general" },
        author: null,
        createdAt: "2026-01-01T00:00:00Z",
        lastActivityAt: "2026-01-02T00:00:00Z",
        messageCount: 12,
        contributorCount: 5,
        contributors: [],
        recentMessageCount: 0,
    },
    isOpening: false,
    excerpt: "The bad one, honestly.",
    createdAt: new Date().toISOString(),
    ...over,
});

const show = (replies: MemberReply[], isOwner = false) => {
    server.use(
        http.get(`${API_BASE}/community/replies`, () =>
            HttpResponse.json(paginated(replies))
        )
    );
    renderWithProviders(
        <ReplyList username="devuser" isOwner={isOwner} canSee />
    );
};

describe("ReplyList", () => {
    it("shows each reply apart, and opens the thread at it", async () => {
        show([
            reply({}),
            reply({ id: 8, excerpt: "Curious what you got.", isOpening: true }),
        ]);
        const rows = await screen.findAllByRole("link");
        expect(rows.map((row) => row.getAttribute("href"))).toEqual([
            "/community/thread/3#message-7",
            "/community/thread/3#message-8",
        ]);
        expect(
            within(rows[0]!).getByText("The bad one, honestly.")
        ).toBeInTheDocument();
        expect(within(rows[0]!).getByText(/^Replied/)).toBeInTheDocument();
        expect(
            within(rows[1]!).getByText(/^Started this thread/)
        ).toBeInTheDocument();
    });

    it("tells its owner what will show there", async () => {
        show([], true);
        expect(await screen.findByText("No replies yet")).toBeInTheDocument();
        expect(
            screen.getByRole("link", { name: "Browse the community" })
        ).toHaveAttribute("href", "/community");
    });
});
