import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Popup from "./Popup";

describe("Popup", () => {
    /* jsdom has no layout to scroll, so this pins the structure that keeps
       the light from lengthening a short popup's scroll. */
    it("keeps the light behind a confirm inside the frame, so a short popup has nothing to scroll", () => {
        render(
            <Popup
                onClose={vi.fn()}
                titleId="t"
                title="Delete log"
                tone="danger"
            />
        );

        const light = screen.getByTestId("popup-light");
        expect(light).toHaveClass("absolute", "inset-0", "overflow-hidden");
        expect(light.firstElementChild).toHaveClass("h-64");
    });

    it("leaves the light out when the game's art leads", () => {
        render(
            <Popup
                onClose={vi.fn()}
                titleId="t"
                title="Lanternfall"
                art="https://images.igdb.com/igdb/image/upload/t_thumb/abc.jpg"
            />
        );

        expect(screen.queryByTestId("popup-light")).not.toBeInTheDocument();
    });
});
