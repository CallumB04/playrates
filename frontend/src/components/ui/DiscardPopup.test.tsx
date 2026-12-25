import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DiscardPopup from "./DiscardPopup";
import Popup from "./Popup";
import { useDiscardGuard } from "./useDiscardGuard";

const Form = ({ dirty, onClose }: { dirty: boolean; onClose: () => void }) => {
    const guard = useDiscardGuard(dirty, onClose);
    return (
        <Popup
            onClose={guard.requestClose}
            canClose={guard.canClose}
            titleId="t"
            title="A form"
        >
            <DiscardPopup guard={guard} />
        </Popup>
    );
};

const open = (dirty: boolean) => {
    const onClose = vi.fn();
    render(<Form dirty={dirty} onClose={onClose} />);
    return onClose;
};

const question = { name: "Discard your changes?" };

describe("DiscardPopup", () => {
    it("closes without a word when nothing has changed", async () => {
        const onClose = open(false);
        await userEvent.click(screen.getByRole("button", { name: "Close" }));
        await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
        expect(screen.queryByRole("dialog", question)).toBeNull();
    });

    it("asks on Escape and on the X, and keeps what's there if told to", async () => {
        const onClose = open(true);
        for (const leave of [
            () => userEvent.keyboard("{Escape}"),
            () =>
                userEvent.click(
                    screen.getAllByRole("button", { name: "Close" })[0]!
                ),
        ]) {
            await leave();
            await screen.findByRole("dialog", question);
            await userEvent.click(
                screen.getByRole("button", { name: "Keep editing" })
            );
            await vi.waitFor(() =>
                expect(screen.queryByRole("dialog", question)).toBeNull()
            );
        }
        expect(onClose).not.toHaveBeenCalled();
    });

    it("closes once the changes are let go", async () => {
        const onClose = open(true);
        await userEvent.keyboard("{Escape}");
        await userEvent.click(
            await screen.findByRole("button", { name: "Discard" })
        );
        await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    });
});
