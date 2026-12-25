import { describe, expect, it } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SegmentedChoice from "./SegmentedChoice";

const Tabs = () => {
    const [value, setValue] = useState<"a" | "b" | "c">("a");
    return (
        <SegmentedChoice
            label="Views"
            segments={[
                { value: "a", label: "First" },
                { value: "b", label: "Second" },
                { value: "c", label: "Third" },
            ]}
            value={value}
            onChange={setValue}
            panelId={(of) => `panel-${of}`}
        />
    );
};

describe("SegmentedChoice as tabs", () => {
    it("wires each tab to its panel, and only the chosen one takes Tab", () => {
        render(<Tabs />);

        const first = screen.getByRole("tab", { name: "First" });
        expect(first).toHaveAttribute("aria-selected", "true");
        expect(first).toHaveAttribute("aria-controls", "panel-a");
        expect(first).toHaveAttribute("tabindex", "0");
        expect(screen.getByRole("tab", { name: "Second" })).toHaveAttribute(
            "tabindex",
            "-1"
        );
    });

    it("moves with the arrows, round from either end", async () => {
        const user = userEvent.setup({ delay: null });
        render(<Tabs />);

        await user.click(screen.getByRole("tab", { name: "First" }));
        await user.keyboard("{ArrowLeft}");
        expect(screen.getByRole("tab", { name: "Third" })).toHaveFocus();
        expect(screen.getByRole("tab", { name: "Third" })).toHaveAttribute(
            "aria-selected",
            "true"
        );

        await user.keyboard("{ArrowRight}");
        expect(screen.getByRole("tab", { name: "First" })).toHaveFocus();
    });
});

describe("SegmentedChoice as a choice", () => {
    const Choice = ({ start }: { start: string }) => {
        const [value, setValue] = useState(start);
        return (
            <SegmentedChoice
                label="Size"
                segments={[
                    { value: "s", label: "Small" },
                    { value: "l", label: "Large" },
                ]}
                value={value}
                onChange={setValue}
            />
        );
    };

    it("is one stop for Tab, and every arrow moves the choice", async () => {
        const user = userEvent.setup({ delay: null });
        render(<Choice start="l" />);
        const small = screen.getByRole("radio", { name: "Small" });
        const large = screen.getByRole("radio", { name: "Large" });

        await user.tab();
        expect(large).toHaveFocus();
        await user.keyboard("{ArrowDown}");
        expect(small).toHaveFocus();
        expect(small).toBeChecked();
        await user.keyboard("{ArrowLeft}");
        expect(large).toBeChecked();
        await user.tab();
        expect(document.body).toHaveFocus();
    });

    it("takes Tab on the first while nothing is chosen", async () => {
        render(<Choice start="" />);
        await userEvent.tab();
        expect(screen.getByRole("radio", { name: "Small" })).toHaveFocus();
    });
});
