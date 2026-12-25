import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Popup from "./Popup";

describe("Popup", () => {
    /* jsdom has no layout to scroll, so this pins the structure that keeps
       the pattern from lengthening a short popup's scroll. */
    it("keeps the pattern inside the frame, so a short popup has nothing to scroll", () => {
        render(<Popup onClose={vi.fn()} titleId="t" title="New list" />);
        expect(screen.getByTestId("popup-pattern")).toHaveClass(
            "absolute",
            "inset-0",
            "overflow-hidden"
        );
    });

    it("is flat when it deletes something", () => {
        render(
            <Popup
                onClose={vi.fn()}
                titleId="t"
                title="Delete log"
                tone="danger"
            />
        );
        expect(screen.queryByTestId("popup-pattern")).not.toBeInTheDocument();
    });

    it("leaves the pattern out when the game's art leads", () => {
        render(
            <Popup
                onClose={vi.fn()}
                titleId="t"
                title="Lanternfall"
                art="https://images.igdb.com/igdb/image/upload/t_thumb/abc.jpg"
            />
        );

        expect(screen.queryByTestId("popup-pattern")).not.toBeInTheDocument();
    });
});
