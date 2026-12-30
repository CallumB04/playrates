import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import LogDetails from "./LogDetails";
import { emptyDraft } from "./logEditorReducer";

const show = (achievementsCompleted: string, achievementsTotal: string) =>
    render(
        <LogDetails
            draft={{
                ...emptyDraft,
                status: "played",
                achievementsCompleted,
                achievementsTotal,
            }}
            dispatch={vi.fn()}
            platform={null}
        />
    );
const bar = () =>
    screen.getByRole("progressbar", { name: "Achievement progress" });

describe("LogDetails' achievements", () => {
    it("says how far through they are, as a figure and a bar", () => {
        show("38", "55");
        expect(screen.getByText("69%")).toBeInTheDocument();
        expect(bar()).toHaveAttribute("aria-valuenow", "69");
    });

    it("gives no figure until there is a total to be part of", () => {
        show("38", "");
        expect(screen.queryByText(/%/)).toBeNull();
        expect(bar()).toHaveAttribute("aria-valuenow", "0");
    });

    it("stops at 100% when more are done than there are", () => {
        show("60", "55");
        expect(screen.getByText("100%")).toBeInTheDocument();
    });
});
