import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { GAMING_25_CATEGORIES, type Gaming25 } from "@playrates/shared";
import { buildGame } from "../../../test/msw/handlers";
import { renderWithProviders } from "../../../test/renderWithProviders";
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

const render = (picks: number) =>
    renderWithProviders(<Gaming25Card username="halcyon" grid={grid(picks)} />);

describe("Gaming25Card", () => {
    it("is one link to the grid, saying how far along it is", () => {
        render(14);
        const card = screen.getByRole("link", { name: "halcyon’s Gaming 25" });
        expect(card).toHaveAttribute("href", "/user/halcyon/gaming-25");
        expect(card).toHaveTextContent("14 of 25");
    });

    it("counts nothing once all 25 are picked", () => {
        render(25);
        expect(screen.queryByText(/of 25/)).toBeNull();
    });

    it("isn't there when nothing has been picked", () => {
        const { container } = render(0);
        expect(container).toBeEmptyDOMElement();
    });
});
