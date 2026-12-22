import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Dropdown from "./Dropdown";

const OPTIONS = [
    { value: "Europe/London", label: "Europe/London" },
    { value: "Europe/Lisbon", label: "Europe/Lisbon" },
    { value: "Asia/Tokyo", label: "Asia/Tokyo" },
];

const open = async (label = "Time zone") =>
    userEvent.click(screen.getByRole("button", { name: label }));

describe("Dropdown", () => {
    it("says when it opens, by click or by key, and not when it closes", async () => {
        const onOpen = vi.fn();
        render(
            <Dropdown
                options={OPTIONS}
                value="Europe/London"
                onChange={vi.fn()}
                onOpen={onOpen}
                aria-label="Pick"
            />
        );
        const trigger = screen.getByRole("button", { name: "Pick" });

        await userEvent.click(trigger);
        expect(onOpen).toHaveBeenCalledTimes(1);
        await userEvent.click(trigger);
        expect(onOpen).toHaveBeenCalledTimes(1);

        trigger.focus();
        await userEvent.keyboard("{ArrowDown}");
        expect(onOpen).toHaveBeenCalledTimes(2);
    });

    it("shows the chosen option on the closed control", () => {
        render(
            <Dropdown
                options={OPTIONS}
                value="Asia/Tokyo"
                onChange={vi.fn()}
                aria-label="Time zone"
            />
        );
        expect(screen.getByRole("button")).toHaveTextContent("Asia/Tokyo");
    });

    it("leads the closed control with its words, but not the menu", async () => {
        render(
            <Dropdown
                options={OPTIONS}
                value="Asia/Tokyo"
                onChange={vi.fn()}
                lead="Zone"
                aria-label="Time zone"
            />
        );
        expect(screen.getByRole("button")).toHaveTextContent("ZoneAsia/Tokyo");

        await open();
        for (const option of screen.getAllByRole("option")) {
            expect(option).not.toHaveTextContent("Zone");
        }
    });

    it("falls back to the placeholder when the value matches nothing", () => {
        render(
            <Dropdown
                options={OPTIONS}
                value="Mars/Olympus"
                onChange={vi.fn()}
                placeholder="Pick one"
                aria-label="Time zone"
            />
        );
        expect(screen.getByRole("button")).toHaveTextContent("Pick one");
    });

    it("commits the option that was clicked", async () => {
        const onChange = vi.fn();
        render(
            <Dropdown
                options={OPTIONS}
                value="Asia/Tokyo"
                onChange={onChange}
                aria-label="Time zone"
            />
        );

        await open();
        await userEvent.click(
            screen.getByRole("option", { name: "Europe/Lisbon" })
        );

        expect(onChange).toHaveBeenCalledWith("Europe/Lisbon");
        expect(screen.queryByRole("listbox")).toBeNull();
    });

    describe("searchable", () => {
        const searchable = (onChange = vi.fn()) => {
            render(
                <Dropdown
                    searchable
                    options={OPTIONS}
                    value="Asia/Tokyo"
                    onChange={onChange}
                    aria-label="Time zone"
                />
            );
            return onChange;
        };

        it("narrows the list as you type", async () => {
            searchable();
            await open();

            expect(screen.getAllByRole("option")).toHaveLength(3);

            await userEvent.type(
                screen.getByRole("combobox", { name: "Filter options" }),
                "lond"
            );

            const remaining = screen.getAllByRole("option");
            expect(remaining).toHaveLength(1);
            expect(remaining[0]).toHaveTextContent("Europe/London");
        });

        it("matches anywhere in the label, not just the start", async () => {
            searchable();
            await open();
            await userEvent.type(
                screen.getByRole("combobox", { name: "Filter options" }),
                "tokyo"
            );
            expect(screen.getAllByRole("option")).toHaveLength(1);
        });

        it("says so when nothing matches, rather than showing an empty menu", async () => {
            searchable();
            await open();
            await userEvent.type(
                screen.getByRole("combobox", { name: "Filter options" }),
                "zzz"
            );

            expect(screen.queryAllByRole("option")).toHaveLength(0);
            expect(screen.getByText(/nothing matches/i)).toBeInTheDocument();
        });

        it("commits what the filter left highlighted on Enter", async () => {
            const onChange = searchable();
            await open();
            await userEvent.type(
                screen.getByRole("combobox", { name: "Filter options" }),
                "lisb{Enter}"
            );
            expect(onChange).toHaveBeenCalledWith("Europe/Lisbon");
        });

        it("types a space into the filter rather than committing on it", async () => {
            const onChange = searchable();
            await open();
            await userEvent.type(
                screen.getByRole("combobox", { name: "Filter options" }),
                "europe "
            );

            expect(onChange).not.toHaveBeenCalled();
            expect(
                screen.getByRole("combobox", { name: "Filter options" })
            ).toHaveValue("europe ");
        });

        it("forgets the filter between openings", async () => {
            searchable();
            await open();
            await userEvent.type(
                screen.getByRole("combobox", { name: "Filter options" }),
                "lond"
            );
            await userEvent.keyboard("{Escape}");

            await open();
            expect(screen.getAllByRole("option")).toHaveLength(3);
        });
    });
});

describe("Dropdown with several values", () => {
    const CONSOLES = [
        { value: "", label: "All" },
        { value: "ds", label: "Nintendo DS" },
        { value: "3ds", label: "Nintendo 3DS" },
        { value: "switch", label: "Switch" },
    ];
    const Several = ({
        values,
        onValuesChange,
    }: {
        values: string[];
        onValuesChange: (values: string[]) => void;
    }) => (
        <Dropdown
            options={CONSOLES}
            values={values}
            onValuesChange={onValuesChange}
            aria-label="Platform"
        />
    );
    const option = (name: RegExp | string) =>
        screen.getByRole("option", { name });

    /* A name used to take that one alone and close the menu: testers
       went for a second and lost the menu. */
    it("ticks a whole row, staying open, in the menu's order", async () => {
        const onValuesChange = vi.fn();
        render(<Several values={["3ds"]} onValuesChange={onValuesChange} />);
        await open("Platform");
        await userEvent.click(screen.getByText("Nintendo DS"));
        expect(onValuesChange).toHaveBeenCalledWith(["ds", "3ds"]);
        expect(screen.getByRole("listbox")).toHaveAttribute(
            "aria-multiselectable",
            "true"
        );
    });

    it("unticks a picked row", async () => {
        const onValuesChange = vi.fn();
        render(
            <Several values={["ds", "3ds"]} onValuesChange={onValuesChange} />
        );
        await open("Platform");
        await userEvent.click(option(/Nintendo DS$/));
        expect(onValuesChange).toHaveBeenCalledWith(["3ds"]);
    });

    it("closes from its cross", async () => {
        render(<Several values={[]} onValuesChange={vi.fn()} />);
        await open("Platform");
        const cross = screen
            .getByText("Pick as many as you like")
            .querySelector("button")!;
        await userEvent.click(cross);
        expect(screen.queryByRole("listbox")).toBeNull();
    });

    it("names two picks when closed, and counts the rest apart", () => {
        const { rerender } = render(
            <Several values={["ds", "3ds"]} onValuesChange={vi.fn()} />
        );
        const trigger = () => screen.getByRole("button", { name: "Platform" });
        expect(trigger()).toHaveTextContent("Nintendo DS, Nintendo 3DS");

        rerender(
            <Several
                values={["ds", "3ds", "switch"]}
                onValuesChange={vi.fn()}
            />
        );
        const count = screen.getByText("+1");
        // Quieter than the names, so the two never read as one.
        expect(count).toHaveClass("text-content-muted");
        expect(trigger()).toHaveTextContent("Nintendo DS, Nintendo 3DS+1");
    });

    it("ticks with Space or Enter, and closes with Escape", async () => {
        const onValuesChange = vi.fn();
        render(<Several values={["ds"]} onValuesChange={onValuesChange} />);
        screen.getByRole("button", { name: "Platform" }).focus();
        await userEvent.keyboard("{Enter}");
        // Lands on the first pick, then steps to the 3DS.
        await userEvent.keyboard("{ArrowDown} ");
        expect(onValuesChange).toHaveBeenLastCalledWith(["ds", "3ds"]);
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await userEvent.keyboard("{Enter}");
        expect(screen.getByRole("listbox")).toBeInTheDocument();
        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("listbox")).toBeNull();
    });

    it("clears every pick with All, and marks All while nothing is picked", async () => {
        const onValuesChange = vi.fn();
        const { rerender } = render(
            <Several
                values={["ds", "switch"]}
                onValuesChange={onValuesChange}
            />
        );
        await open("Platform");
        await userEvent.click(option("All"));
        expect(onValuesChange).toHaveBeenCalledWith([]);

        rerender(<Several values={[]} onValuesChange={onValuesChange} />);
        await open("Platform");
        expect(option("All")).toHaveAttribute("aria-selected", "true");
        expect(option(/Switch/)).toHaveAttribute("aria-selected", "false");
    });

    it("has focus in the menu, saying which option is highlighted", async () => {
        const onChange = vi.fn();
        render(
            <Dropdown
                options={OPTIONS}
                value="Europe/London"
                onChange={onChange}
                aria-label="Time zone"
            />
        );
        const trigger = screen.getByRole("button", { name: "Time zone" });
        await open();

        const menu = screen.getByRole("listbox", { name: "Time zone" });
        const highlighted = () =>
            document.getElementById(
                menu.getAttribute("aria-activedescendant") ?? ""
            );
        expect(menu).toHaveFocus();
        await userEvent.keyboard("{ArrowDown}");
        expect(highlighted()).toBe(
            screen.getByRole("option", { name: "Europe/Lisbon" })
        );

        await userEvent.keyboard("{Enter}");
        expect(onChange).toHaveBeenCalledWith("Europe/Lisbon");
        expect(trigger).toHaveFocus();
    });

    it("says the highlighted option from the filter, where focus is", async () => {
        render(
            <Dropdown
                searchable
                options={OPTIONS}
                value="Europe/London"
                onChange={vi.fn()}
                aria-label="Time zone"
            />
        );
        await open();
        const filter = screen.getByRole("combobox", { name: "Filter options" });
        expect(filter).toHaveFocus();
        await userEvent.type(filter, "tokyo");
        expect(filter).toHaveAttribute(
            "aria-activedescendant",
            screen.getByRole("option", { name: "Asia/Tokyo" }).id
        );
    });
});
