import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CommunityMessage, ThreadDetail } from "@playrates/shared";
import { renderWithProviders } from "../../../test/renderWithProviders";
import PatchNotesThread from "./PatchNotesThread";

const entry = (
    id: number,
    title: string,
    createdAt: string
): CommunityMessage => ({
    id,
    threadId: 1,
    parentId: null,
    author: { id: "a", username: "team", avatarUrl: null, accent: "lime" },
    body: { type: "doc", content: [] },
    isOpening: false,
    deleted: false,
    createdAt,
    editedAt: null,
    voteCount: 0,
    votedByViewer: false,
    myReaction: null,
    reactions: [],
    canEdit: false,
    canDelete: false,
    replies: [],
    patchNote: {
        title,
        intro: null,
        items: [{ kind: "fix", text: `Fixed in ${title}`, link: null }],
        outro: null,
    },
});

const RELEASES = [
    entry(10, "v1.0 - Official Launch", "2026-10-03T12:00:00Z"),
    entry(11, "v1.1", "2026-10-29T12:00:00Z"),
];

const detail = (canPost: boolean, messages = RELEASES): ThreadDetail => ({
    thread: {
        id: 1,
        title: "PlayRates patch notes",
        subject: { kind: "patch_notes" },
        author: null,
        createdAt: "2026-10-01T00:00:00Z",
        lastActivityAt: "2026-11-01T00:00:00Z",
        messageCount: 2,
        contributorCount: 1,
        contributors: [],
        recentMessageCount: 0,
    },
    // Oldest first, as the API gives them.
    messages,
    canPost,
    canDeleteThread: false,
});

const render = (
    canPost = false,
    onPost = vi.fn(),
    messages = RELEASES,
    hash = ""
) =>
    renderWithProviders(
        <PatchNotesThread
            detail={detail(canPost, messages)}
            viewerId={undefined}
            actions={{
                onVote: vi.fn(),
                onSaveEdit: vi.fn(),
                onDelete: vi.fn(),
            }}
            landedOn={null}
            onPost={onPost}
        />,
        { route: `/community/thread/1${hash}` }
    );

describe("PatchNotesThread", () => {
    it("heads each release with its version and name, newest first", () => {
        render();
        expect(
            screen
                .getAllByRole("heading", { level: 2 })
                .map((h) => h.textContent)
        ).toEqual(["v1.1 ", "v1.0 Official Launch"]);
    });

    it("keeps a big release's small ones under it, a few at a time", async () => {
        render(false, vi.fn(), [
            RELEASES[0]!,
            ...[1, 2, 3, 4, 5].map((n) =>
                entry(20 + n, `v1.0.${n}`, `2026-10-0${3 + n}T12:00:00Z`)
            ),
        ]);
        const small = () =>
            screen
                .getAllByRole("heading", { level: 3 })
                .map((h) => h.textContent)
                .filter((text) => text?.startsWith("v"));
        expect(small()).toEqual(["v1.0.5", "v1.0.4", "v1.0.3"]);
        await userEvent.click(
            screen.getByRole("button", { name: "Show 2 earlier updates" })
        );
        expect(small()).toHaveLength(5);
    });

    it("lists the big releases to jump to, and none for a lone one", () => {
        const { unmount } = render();
        const index = screen.getByRole("navigation", { name: "Releases" });
        expect(
            within(index)
                .getAllByRole("link")
                .map((l) => l.getAttribute("href"))
        ).toEqual([
            "/community/thread/1#message-11",
            "/community/thread/1#message-10",
        ]);
        unmount();
        render(false, vi.fn(), [RELEASES[0]!]);
        expect(
            screen.queryByRole("navigation", { name: "Releases" })
        ).toBeNull();
    });

    describe("with twenty versions", () => {
        const twenty = Array.from({ length: 20 }, (_, i) =>
            entry(100 + i, `v1.${i}`, "2026-10-03T12:00:00Z")
        );

        it("names three to jump to, with the rest in a menu, and draws more when asked", async () => {
            render(false, vi.fn(), twenty);
            const index = screen.getByRole("navigation", { name: "Releases" });
            expect(
                within(index)
                    .getAllByRole("link")
                    .map((l) => l.textContent)
            ).toEqual(["v1.19", "v1.18", "v1.17"]);
            expect(
                within(index).getByRole("button", { name: /Older versions/ })
            ).toBeInTheDocument();

            const drawn = () =>
                screen.getAllByRole("heading", { level: 2 }).length;
            expect(drawn()).toBe(5);
            await userEvent.click(
                screen.getByRole("button", { name: "Show older versions" })
            );
            expect(drawn()).toBe(10);
        });

        it("draws as far down as the one a link points at", () => {
            render(false, vi.fn(), twenty, "#message-103");
            expect(
                screen.getByRole("heading", { level: 2, name: "v1.3" })
            ).toBeInTheDocument();
        });
    });

    it("keeps the editor out of the way until it's asked for", async () => {
        const user = userEvent.setup();
        render(true);
        expect(screen.queryByLabelText("Title")).toBeNull();
        await user.click(
            screen.getByRole("button", { name: /Write patch notes/ })
        );
        expect(screen.getByLabelText("Title")).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: "Cancel" }));
        expect(screen.queryByLabelText("Title")).toBeNull();
    });

    it("offers no editor to a reader", () => {
        render(false);
        expect(
            screen.queryByRole("button", { name: /Write patch notes/ })
        ).toBeNull();
    });
});
