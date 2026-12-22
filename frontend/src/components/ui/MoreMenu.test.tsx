import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MoreMenu from "./MoreMenu";

describe("MoreMenu", () => {
    it("opens its actions in words and closes once one is chosen", async () => {
        const report = vi.fn();
        render(
            <MoreMenu
                label="More for ana"
                items={[
                    { label: "Report profile", onSelect: report },
                    { label: "Block ana", onSelect: vi.fn(), tone: "danger" },
                ]}
            />
        );
        const button = screen.getByRole("button", { name: "More for ana" });
        expect(screen.queryByRole("menu")).toBeNull();

        await userEvent.click(button);
        expect(button).toHaveAttribute("aria-expanded", "true");
        expect(screen.getAllByRole("menuitem")).toHaveLength(2);

        await userEvent.click(
            screen.getByRole("menuitem", { name: "Report profile" })
        );
        expect(report).toHaveBeenCalledOnce();
        expect(screen.queryByRole("menu")).toBeNull();
    });

    it("closes on Escape without choosing", async () => {
        const block = vi.fn();
        render(
            <MoreMenu
                label="More"
                items={[{ label: "Block ana", onSelect: block }]}
            />
        );
        await userEvent.click(screen.getByRole("button", { name: "More" }));
        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("menu")).toBeNull();
        expect(block).not.toHaveBeenCalled();
    });

    it("draws nothing with nothing to offer", () => {
        const { container } = render(<MoreMenu label="More" items={[]} />);
        expect(container).toBeEmptyDOMElement();
    });
});
