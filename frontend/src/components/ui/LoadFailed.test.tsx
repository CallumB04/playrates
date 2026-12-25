import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoadFailed from "./LoadFailed";

describe("LoadFailed", () => {
    it("says what didn't load, aloud, and asks again when told to", async () => {
        const onRetry = vi.fn();
        render(<LoadFailed title="This list didn’t load" onRetry={onRetry} />);
        expect(screen.getByRole("alert")).toHaveTextContent(
            "This list didn’t load"
        );
        await userEvent.click(
            screen.getByRole("button", { name: "Try again" })
        );
        expect(onRetry).toHaveBeenCalledOnce();
    });
});
