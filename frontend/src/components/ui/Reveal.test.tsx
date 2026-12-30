import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Reveal from "./Reveal";

const box = (open: boolean) => (
    <Reveal id="more" open={open}>
        <button type="button">Inside</button>
    </Reveal>
);

describe("Reveal", () => {
    it("holds nothing until it's opened", () => {
        render(box(false));
        expect(screen.queryByText("Inside")).toBeNull();
    });

    it("can't be reached as it closes, and is gone once it has", async () => {
        const { rerender } = render(box(true));
        expect(screen.getByText("Inside")).toBeInTheDocument();

        rerender(box(false));
        expect(document.getElementById("more")).toHaveAttribute("inert");
        await waitFor(() => expect(screen.queryByText("Inside")).toBeNull());
    });
});
