import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../test/renderWithProviders";
import CategoryRatingPopup from "./CategoryRatingPopup";

const all = { gameplay: 9, story: 8, art: 7, soundtrack: 6, characters: 8 };

const open = (initial: typeof all | null, current: number | null) => {
    const onSave = vi.fn();
    renderWithProviders(
        <CategoryRatingPopup
            gameTitle="Hades"
            initial={initial}
            current={current}
            onSave={onSave}
            onClose={() => {}}
        />
    );
    return onSave;
};

/* Arrowing up from nothing lands on 1, then each press adds one. */
const score = async (name: string, value: number) => {
    const slider = screen.getByRole("slider", { name });
    slider.focus();
    await userEvent.keyboard("{Home}");
    for (let v = 1; v < value; v++) await userEvent.keyboard("{ArrowRight}");
};

describe("CategoryRatingPopup", () => {
    it("won't save until all five are scored, and says how many are left", async () => {
        const onSave = open(null, null);
        const save = screen.getByRole("button", { name: "Save scores" });

        await score("Gameplay", 9);
        await score("Story", 8);
        expect(save).toBeDisabled();
        expect(screen.getByText(/2 of 5 scored/)).toBeInTheDocument();

        await score("Art style", 7);
        await score("Soundtrack", 6);
        await score("Characters", 8);
        expect(save).toBeEnabled();
        expect(
            screen.getByText("This will be your rating.")
        ).toBeInTheDocument();

        await userEvent.click(save);
        expect(onSave).toHaveBeenCalledWith(all, 7.5);
    });

    it("asks whether to replace a different rating, and can keep it", async () => {
        const onSave = open(all, 9);

        expect(screen.getByText("You rated it 9 before.")).toBeInTheDocument();
        await userEvent.click(screen.getByRole("radio", { name: "Keep 9" }));
        await userEvent.click(
            screen.getByRole("button", { name: "Save scores" })
        );

        expect(onSave).toHaveBeenCalledWith(all, undefined);
    });

    it("replaces it with the average when that's the choice", async () => {
        const onSave = open(all, 9);
        await userEvent.click(screen.getByRole("radio", { name: "Use 7.5" }));
        await userEvent.click(
            screen.getByRole("button", { name: "Save scores" })
        );
        expect(onSave).toHaveBeenCalledWith(all, 7.5);
    });

    it("takes saved scores away, leaving the rating", async () => {
        const onSave = open(all, 7.5);
        await userEvent.click(
            screen.getByRole("button", { name: "Remove scores" })
        );
        expect(onSave).toHaveBeenCalledWith(null);
    });
});
