import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ShelfSort from "./ShelfSort";

describe("ShelfSort in the filters' sheet", () => {
    it("labels the sort as a field and spells out both directions", async () => {
        const onChange = vi.fn();
        render(
            <ShelfSort
                sort="rating"
                direction="desc"
                isMyAccount
                shelf="played"
                onChange={onChange}
                inForm
            />
        );
        expect(screen.getByLabelText("Sort by")).toBeInTheDocument();
        await userEvent.click(
            screen.getByRole("radio", { name: /first$/i, checked: false })
        );
        expect(onChange).toHaveBeenCalledWith({ direction: "asc" });
    });
});
