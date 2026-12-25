import { expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ChoosePins from "./ChoosePins";

it("asks before losing a new choice of pins, and not when it's as it was", async () => {
    const onClose = vi.fn();
    renderWithProviders(
        <ChoosePins
            title="Pinned lists"
            slots={2}
            slotItem="slot_pinned_list"
            pinned={[1]}
            choices={[
                { id: 1, title: "Best RPGs", detail: "3 games" },
                { id: 2, title: "Cosy games", detail: "5 games" },
            ]}
            loading={false}
            saving={false}
            onSave={vi.fn()}
            onClose={onClose}
        />
    );
    const cosy = () => screen.getByRole("button", { name: /Cosy games/ });
    const cancel = () =>
        userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await userEvent.click(cosy());
    await cancel();
    await userEvent.click(
        await screen.findByRole("button", { name: "Keep editing" })
    );
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(cosy());
    await cancel();
    expect(onClose).toHaveBeenCalled();
});
