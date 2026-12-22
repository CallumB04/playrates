import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../../test/msw/server";
import { renderWithProviders } from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import { ApiError } from "../../api/client";
import { RATE_LIMITED_MESSAGE } from "../../lib/saveErrors";
import { buildProfile } from "../../test/msw/handlers";
import ReactionBar from "./ReactionBar";

// The purchase popup reads who's signed in. The same one each render.
const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("../../contexts/AuthContext", () => ({ useAuth: () => auth }));
auth.user = buildProfile();

const bar = (props: Partial<Parameters<typeof ReactionBar>[0]> = {}) => {
    const onReact = vi.fn((): unknown => new Promise(() => {}));
    renderWithProviders(
        <ReactionBar
            voteCount={3}
            myReaction={null}
            reactions={[{ reaction: "upvote", count: 3 }]}
            onReact={onReact}
            {...props}
        />
    );
    return { onReact, user: userEvent.setup() };
};

describe("ReactionBar", () => {
    it("shows an upvote the moment it is pressed, before the server answers", async () => {
        const { onReact, user } = bar();
        await user.click(
            screen.getByRole("button", { name: "Upvote this review, 3 so far" })
        );

        const upvote = screen.getByRole("button", {
            name: "Remove your upvote from this review",
        });
        expect(upvote).toHaveAttribute("aria-pressed", "true");
        expect(upvote).toHaveTextContent("4");
        expect(onReact).toHaveBeenCalledWith("upvote");
    });

    it("takes it back when the request fails, and says so", async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <>
                <ReactionBar
                    voteCount={3}
                    myReaction={null}
                    reactions={[{ reaction: "upvote", count: 3 }]}
                    onReact={() =>
                        Promise.reject(new ApiError("Too many", 429))
                    }
                />
                <ToastStack />
            </>
        );
        await user.click(
            screen.getByRole("button", { name: "Upvote this review, 3 so far" })
        );
        expect(
            await screen.findByRole("button", {
                name: "Upvote this review, 3 so far",
            })
        ).toHaveTextContent("3");
        expect(
            await screen.findByText(RATE_LIMITED_MESSAGE)
        ).toBeInTheDocument();
    });

    it("shows other reactions people left beside the upvote", () => {
        bar({
            reactions: [
                { reaction: "upvote", count: 2 },
                { reaction: "fire", count: 5 },
            ],
        });
        expect(
            screen.getByRole("button", {
                name: "React Fire to this review, 5 so far",
            })
        ).toBeInTheDocument();
    });

    it("opens the everyday reactions to everyone, and names each one", async () => {
        const { user } = bar();
        await user.click(
            screen.getByRole("button", {
                name: "Add a reaction to this review",
            })
        );
        const picker = within(
            screen.getByRole("dialog", { name: "Reactions" })
        );
        for (const name of ["Upvote", "Fire", "Love", "LOL", "GG"]) {
            const option = picker.getByRole("button", { name });
            expect(option).not.toHaveAttribute("aria-disabled");
            expect(option).toHaveTextContent(name);
        }
        expect(
            picker.getByRole("button", { name: "Get GOAT" })
        ).toHaveTextContent("GOAT");
    });

    it("moves focus into the picker, along it by arrows, and back on Escape", async () => {
        const { onReact, user } = bar();
        const plus = screen.getByRole("button", {
            name: "Add a reaction to this review",
        });
        await user.click(plus);
        const picker = within(
            screen.getByRole("dialog", { name: "Reactions" })
        );
        await waitFor(() =>
            expect(picker.getByRole("button", { name: "Upvote" })).toHaveFocus()
        );
        expect(picker.getByRole("button", { name: "Fire" })).toHaveAttribute(
            "tabindex",
            "-1"
        );

        await user.keyboard("{ArrowRight}");
        expect(picker.getByRole("button", { name: "Fire" })).toHaveFocus();
        await user.keyboard("{ArrowDown}");
        expect(picker.getByRole("button", { name: "Get GOAT" })).toHaveFocus();
        await user.keyboard("{ArrowUp}{ArrowLeft}{ArrowLeft}");
        expect(picker.getByRole("button", { name: "Get Sad" })).toHaveFocus();

        await user.keyboard("{Escape}");
        expect(screen.queryByRole("dialog", { name: "Reactions" })).toBeNull();
        expect(plus).toHaveFocus();
        expect(onReact).not.toHaveBeenCalled();
    });

    it("starts on your reaction, and hands focus back once one is picked", async () => {
        const { onReact, user } = bar({ myReaction: "upvote" });
        const plus = screen.getByRole("button", {
            name: "Add a reaction to this review",
        });
        await user.click(plus);
        await user.keyboard("{End}");
        await user.keyboard("{Home}{ArrowRight}");
        const fire = screen.getByRole("button", { name: "Fire" });
        expect(fire).toHaveFocus();
        await user.keyboard("{Enter}");
        expect(onReact).toHaveBeenCalledWith("fire");
        expect(plus).toHaveFocus();
    });

    it("closes and returns to the plus when Tab leaves the picker", async () => {
        const { user } = bar();
        const plus = screen.getByRole("button", {
            name: "Add a reaction to this review",
        });
        await user.click(plus);
        await waitFor(() =>
            expect(screen.getByRole("button", { name: "Upvote" })).toHaveFocus()
        );
        await user.tab();
        expect(
            screen.getByRole("link", { name: "More reactions in the shop" })
        ).toHaveFocus();
        await user.tab();
        expect(screen.queryByRole("dialog", { name: "Reactions" })).toBeNull();
        expect(plus).toHaveFocus();
    });

    // Hung inside the bar, a list's card with overflow hidden cut it off.
    it("floats the picker over the page, outside the bar's card", async () => {
        const { onReact, user } = bar();
        const card = screen
            .getByRole("button", { name: "Add a reaction to this review" })
            .closest("div")!;
        await user.click(
            screen.getByRole("button", {
                name: "Add a reaction to this review",
            })
        );
        const picker = screen.getByRole("dialog", { name: "Reactions" });
        expect(card.contains(picker)).toBe(false);
        expect(picker.style.position).toBe("fixed");

        // Pressing inside it isn't taken for a press outside.
        await user.click(
            within(picker).getByRole("button", { name: /^Upvote/ })
        );
        expect(onReact).toHaveBeenCalledWith("upvote");
    });

    // A reaction from the shop is bought where you are, not in the shop.
    it("sells a shop reaction in place, then reacts with it", async () => {
        const bought = vi.fn();
        server.use(
            http.get("http://localhost:3000/api/v1/shop", () =>
                HttpResponse.json({
                    tokens: 100,
                    items: [
                        {
                            item: "react_goat",
                            kind: "reaction",
                            group: "reaction",
                            label: "GOAT",
                            price: 60,
                            owned: 0,
                            maxOwned: 1,
                            affordable: true,
                        },
                    ],
                })
            ),
            http.get(
                "http://localhost:3000/api/v1/progress/devuser/badges",
                () =>
                    HttpResponse.json({
                        level: 3,
                        xp: 400,
                        frame: null,
                        held: [],
                        showcase: [],
                        layout: "row",
                        progress: [],
                    })
            ),
            http.post(
                "http://localhost:3000/api/v1/shop/react_goat/buy",
                () => {
                    bought();
                    return HttpResponse.json({ tokens: 40, owned: 1 });
                }
            )
        );
        const { onReact, user } = bar();
        await user.click(
            screen.getByRole("button", {
                name: "Add a reaction to this review",
            })
        );
        await user.click(screen.getByRole("button", { name: "Get GOAT" }));

        const sheet = await screen.findByRole("dialog", { name: "GOAT" });
        await user.click(within(sheet).getByRole("button", { name: "Buy" }));

        await waitFor(() => expect(onReact).toHaveBeenCalledWith("goat"));
        expect(bought).toHaveBeenCalledOnce();
    });

    it("shows no noughts: with nothing left yet, only the plus", async () => {
        const { onReact, user } = bar({ voteCount: 0, reactions: [] });
        expect(screen.queryByRole("button", { name: /Upvote/ })).toBeNull();

        await user.click(
            screen.getByRole("button", {
                name: "Add a reaction to this review",
            })
        );
        await user.click(screen.getByRole("button", { name: "Upvote" }));
        expect(onReact).toHaveBeenCalledWith("upvote");
        expect(
            screen.getByRole("button", {
                name: "Remove your upvote from this review",
            })
        ).toHaveTextContent("1");
    });

    it("shows nothing at all where nobody can react and nobody has", () => {
        const { container } = renderWithProviders(
            <ReactionBar
                voteCount={0}
                myReaction={null}
                reactions={[]}
                onReact={() => {}}
                disabledReason="Join to react"
            />
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("lets nobody react while saying why, and still shows the count", () => {
        bar({ disabledReason: "Join to react" });
        expect(
            screen.getByRole("button", {
                name: "3 upvotes on this review. Join to react",
            })
        ).toBeDisabled();
        expect(
            screen.queryByRole("button", {
                name: "Add a reaction to this review",
            })
        ).toBeNull();
    });

    it("says whose review it is, and how many upvotes, in its buttons", () => {
        bar({
            by: "sable",
            voteCount: 1,
            reactions: [{ reaction: "upvote", count: 1 }],
        });
        expect(
            screen.getByRole("button", {
                name: "Upvote sable’s review, 1 so far",
            })
        ).toBeInTheDocument();
        expect(
            screen.getByRole("button", {
                name: "Add a reaction to sable’s review",
            })
        ).toBeInTheDocument();
    });

    it("counts one upvote as one", () => {
        bar({
            voteCount: 1,
            reactions: [{ reaction: "upvote", count: 1 }],
            disabledReason: "Join to react",
        });
        expect(
            screen.getByRole("button", {
                name: "1 upvote on this review. Join to react",
            })
        ).toBeInTheDocument();
    });
});
