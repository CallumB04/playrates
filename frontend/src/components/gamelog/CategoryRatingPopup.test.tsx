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

/* Home lands on 1, then each press adds one. */
const score = async (name: string, value: number) => {
    const slider = screen.getByRole("slider", { name });
    slider.focus();
    await userEvent.keyboard("{Home}");
    for (let v = 1; v < value; v++) await userEvent.keyboard("{ArrowRight}");
};

const average = () =>
    screen.getByText("Average").parentElement?.nextElementSibling?.textContent;

describe("CategoryRatingPopup", () => {
    it("averages as it's scored, and saves once all five are", async () => {
        const onSave = open(null, null);
        const save = screen.getByRole("button", { name: "Save" });
        expect(average()).toBe("–/10");

        await score("Gameplay", 9);
        expect(average()).toBe("9/10");
        await score("Story", 6);
        expect(average()).toBe("7.5/10");
        expect(screen.getByText("2 of 5 scored")).toBeInTheDocument();
        expect(save).toBeDisabled();

        await score("Story", 8);
        await score("Art style", 7);
        await score("Soundtrack", 6);
        await score("Characters", 8);
        expect(save).toBeEnabled();
        expect(
            screen.getByText("This will be your rating")
        ).toBeInTheDocument();

        await userEvent.click(save);
        expect(onSave).toHaveBeenCalledWith(all, 7.5);
    });

    it("keeps a different rating there already when switched off", async () => {
        const onSave = open(all, 9);

        expect(
            screen.getByText("Your current rating is 9")
        ).toBeInTheDocument();
        const swap = screen.getByRole("switch", {
            name: "Use the average as your new rating",
        });
        expect(swap).toBeChecked();
        await userEvent.click(swap);
        await userEvent.click(screen.getByRole("button", { name: "Save" }));

        expect(onSave).toHaveBeenCalledWith(all, undefined);
    });

    it("replaces it with the average when left on", async () => {
        const onSave = open(all, 9);
        await userEvent.click(screen.getByRole("button", { name: "Save" }));
        expect(onSave).toHaveBeenCalledWith(all, 7.5);
    });

    it("takes saved scores away, leaving the rating", async () => {
        const onSave = open(all, 7.5);
        await userEvent.click(screen.getByRole("button", { name: "Remove" }));
        expect(onSave).toHaveBeenCalledWith(null);
    });

    it("asks before dropping scores just given", async () => {
        const onClose = vi.fn();
        renderWithProviders(
            <CategoryRatingPopup
                initial={all}
                current={9}
                onSave={vi.fn()}
                onClose={onClose}
            />
        );
        await score("Gameplay", 3);
        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(
            await screen.findByRole("dialog", { name: "Discard your changes?" })
        ).toBeInTheDocument();
        expect(onClose).not.toHaveBeenCalled();
    });
});
