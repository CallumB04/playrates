import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderWithProviders } from "../../../test/renderWithProviders";
import Gaming25Prompt from "./Gaming25Prompt";

const still = vi.hoisted(() => ({ value: false }));
vi.mock("../../../hooks/usePrefersReducedMotion", () => ({
    usePrefersReducedMotion: () => still.value,
}));

/** The newest picture, over any still fading out. */
const shown = (container: HTMLElement) =>
    [...container.querySelectorAll("img")].at(-1)!.src;

afterEach(() => {
    vi.useRealTimers();
    still.value = false;
});

describe("Gaming25Prompt", () => {
    it("opens your own Gaming 25", () => {
        renderWithProviders(<Gaming25Prompt username="tester" />);
        expect(
            screen.getByRole("link", { name: "Make your Gaming 25" })
        ).toHaveAttribute("href", "/user/tester/gaming-25");
    });

    it("moves from one game’s art to the next", () => {
        vi.useFakeTimers();
        const { container } = renderWithProviders(
            <Gaming25Prompt username="tester" />
        );
        const first = shown(container);
        act(() => vi.advanceTimersByTime(6000));
        expect(shown(container)).not.toBe(first);
    });

    it("stays on the first for anyone who asked for less motion", () => {
        still.value = true;
        vi.useFakeTimers();
        const { container } = renderWithProviders(
            <Gaming25Prompt username="tester" />
        );
        const first = shown(container);
        act(() => vi.advanceTimersByTime(60000));
        expect(shown(container)).toBe(first);
    });
});
