import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Lock, UserRound } from "lucide-react";
import SettingsNav from "./SettingsNav";

const sections = [
    { id: "account", label: "Account", icon: UserRound },
    { id: "privacy", label: "Privacy", icon: Lock },
];

describe("SettingsNav", () => {
    it("marks the section it's on, and picks another from the row", async () => {
        const onSelect = vi.fn();
        const user = userEvent.setup({ delay: null });
        render(
            <SettingsNav
                sections={sections}
                active="account"
                onSelect={onSelect}
            />
        );
        const [row] = screen.getAllByRole("navigation", {
            name: "Settings sections",
        });

        expect(
            within(row!).getByRole("button", { name: "Account" })
        ).toHaveAttribute("aria-current", "page");
        await user.click(within(row!).getByRole("button", { name: "Privacy" }));

        expect(onSelect).toHaveBeenCalledWith("privacy");
    });
});
