import { afterEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import { LogFlowProvider } from "./LogFlow";
import { useLogFlow } from "./useLogFlow";
import { goOffline } from "../../test/offline";

afterEach(() => vi.restoreAllMocks());

const Buttons = () => {
    const flow = useLogFlow();
    return (
        <>
            <button type="button" onClick={() => flow.open(1)}>
                Log this game
            </button>
            <button type="button" onClick={() => flow.edit(1, 7)}>
                Update
            </button>
            <button type="button" onClick={() => flow.addToList(1)}>
                Add to list
            </button>
        </>
    );
};

describe("LogFlow offline", () => {
    /* Nothing could be saved, so no form opens to fail: it says why. */
    it("says logging is off instead of opening the editor or the lists", async () => {
        const user = userEvent.setup();
        goOffline();
        renderWithProviders(
            <LogFlowProvider>
                <Buttons />
                <ToastStack />
            </LogFlowProvider>
        );

        for (const name of ["Log this game", "Update", "Add to list"]) {
            await user.click(screen.getByRole("button", { name }));
        }

        expect(
            await screen.findAllByText(
                "You’re offline. Logging is off until you’re back online."
            )
        ).not.toHaveLength(0);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});
