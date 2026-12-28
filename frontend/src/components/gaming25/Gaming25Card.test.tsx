import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { GAMING_25_CATEGORIES, type Gaming25 } from "@playrates/shared";
import { buildGame } from "../../test/msw/handlers";
import { renderWithProviders } from "../../test/renderWithProviders";
import Gaming25Card from "./Gaming25Card";

const grid = (count: number): Gaming25 => ({
    owner: {
        username: "halcyon",
        avatarUrl: null,
        accent: "indigo",
        cardTheme: "default",
    },
    picks: GAMING_25_CATEGORIES.slice(0, count).map(({ key }, i) => ({
        category: key,
        game: buildGame({ id: i + 1, title: `Game ${i + 1}` }),
    })),
    updatedAt: "2026-12-01T00:00:00Z",
    loveCount: 0,
    lovedByViewer: false,
});

const render = (picks: number, isOwner: boolean) =>
    renderWithProviders(
        <Gaming25Card username="halcyon" isOwner={isOwner} grid={grid(picks)} />
    );

describe("Gaming25Card", () => {
    it("is one link to the grid, saying how far along it is", () => {
        render(14, false);
        const card = screen.getByRole("link", { name: "halcyon’s Gaming 25" });
        expect(card).toHaveAttribute("href", "/user/halcyon/gaming-25");
        expect(card).toHaveTextContent("14 of 25");
    });

    it("counts nothing once all 25 are picked", () => {
        render(25, false);
        expect(screen.queryByText(/of 25/)).toBeNull();
    });

    it("invites its owner to begin one", () => {
        render(0, true);
        expect(
            screen.getByRole("link", { name: "Make your Gaming 25" })
        ).toHaveTextContent("Best story");
    });

    it("isn't there for a visitor when there's none", () => {
        const { container } = render(0, false);
        expect(container).toBeEmptyDOMElement();
    });
});
