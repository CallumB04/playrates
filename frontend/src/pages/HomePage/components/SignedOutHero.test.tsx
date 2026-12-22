import { act } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders";
import SignedOutHero from "./SignedOutHero";

const settled = vi.hoisted(() => ({
    run: undefined as (() => void) | undefined,
}));
vi.mock("../../../lib/whenSettled", () => ({
    whenSettled: (run: () => void) => {
        settled.run = run;
        return () => {
            settled.run = undefined;
        };
    },
}));

const show = () =>
    renderWithProviders(
        <SignedOutHero
            siteStats={undefined}
            covers={undefined}
            onStart={vi.fn()}
        />
    );
const drawing = () => document.querySelector(".logo-draw-again");

describe("SignedOutHero", () => {
    beforeEach(() => {
        settled.run = undefined;
    });

    it("draws the logo when the page has settled, and not on the way back", () => {
        const { unmount } = show();
        expect(drawing()).toBeNull();
        act(() => settled.run!());
        expect(drawing()).not.toBeNull();
        unmount();

        show();
        expect(settled.run).toBeUndefined();
        expect(drawing()).toBeNull();
    });
});
