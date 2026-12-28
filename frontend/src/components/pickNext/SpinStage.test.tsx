import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PickCandidate } from "@playrates/shared";
import SpinStage from "./SpinStage";

const candidate = (id: number, title: string): PickCandidate => ({
    game: {
        id,
        slug: title.toLowerCase(),
        title,
        coverUrl: `https://x.test/${id}.jpg`,
        artworkUrl: `https://x.test/wide-${id}.jpg`,
        releaseDate: null,
    },
    hype: null,
    backlogLogId: id,
    sources: [{ kind: "backlog" }],
});
const HADES = candidate(1, "Hades");
const PORTAL = candidate(2, "Portal");

const motion = (reduced: boolean) =>
    vi.spyOn(window, "matchMedia").mockImplementation(
        (query: string) =>
            ({
                matches: reduced && query.includes("reduced-motion"),
                addEventListener: () => {},
                removeEventListener: () => {},
            }) as unknown as MediaQueryList
    );

const stage = (candidates: PickCandidate[]) => {
    const onPlay = vi.fn();
    const onResult = vi.fn();
    render(
        <SpinStage
            size="page"
            heading="Let us pick your next game"
            candidates={candidates}
            onPlay={onPlay}
            onResult={onResult}
            extra={<p>From your backlog</p>}
        />
    );
    return { onPlay, onResult };
};

describe("SpinStage", () => {
    beforeEach(() => void motion(true));
    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("lands at once with reduced motion, says what it landed on, and spins again on to another", async () => {
        const user = userEvent.setup();
        const { onPlay, onResult } = stage([HADES, PORTAL]);
        expect(onResult).toHaveBeenLastCalledWith(null);
        vi.spyOn(Math, "random").mockReturnValue(0);

        await user.click(screen.getByRole("button", { name: "Spin" }));
        expect(screen.getByRole("heading", { name: "Hades" })).toHaveFocus();
        expect(onResult).toHaveBeenLastCalledWith(HADES);
        expect(screen.queryByText("From your backlog")).not.toBeInTheDocument();

        await user.click(screen.getByRole("button", { name: "Spin again" }));
        expect(screen.getByRole("heading", { name: "Portal" })).toHaveFocus();
        await user.click(screen.getByRole("button", { name: "Play this one" }));
        expect(onPlay).toHaveBeenCalledWith(PORTAL);
    });

    it("turns the reel first, and can't be spun twice at once", () => {
        motion(false);
        vi.useFakeTimers({
            toFake: [
                "setTimeout",
                "clearTimeout",
                "requestAnimationFrame",
                "cancelAnimationFrame",
                "performance",
            ],
        });
        stage([HADES, PORTAL]);
        const spin = screen.getByRole("button", { name: "Spin" });
        act(() => spin.click());
        expect(screen.getByRole("status")).toHaveTextContent(
            "Spinning through your games"
        );
        expect(spin).toHaveAttribute("aria-disabled", "true");
        act(() => spin.click());
        act(() => void vi.advanceTimersByTime(3000));
        expect(
            screen.queryByRole("button", { name: "Play this one" })
        ).not.toBeInTheDocument();
        act(() => void vi.advanceTimersByTime(4000));
        expect(
            screen.getByRole("button", { name: "Play this one" })
        ).toBeVisible();
        expect(screen.getByRole("status")).toBeEmptyDOMElement();
    });

    it("keeps a game's art behind it, the pick's coming in over the last once it's loaded", async () => {
        const user = userEvent.setup();
        stage([HADES, PORTAL]);
        const behind = () => [
            ...document.querySelectorAll<HTMLImageElement>(
                ".pointer-events-none > img"
            ),
        ];
        const [first] = behind();
        expect(first).toHaveClass("blur-xl", "opacity-0");
        fireEvent.load(first!);
        expect(first).not.toHaveClass("opacity-0");

        vi.spyOn(Math, "random").mockReturnValue(0);
        await user.click(screen.getByRole("button", { name: "Spin" }));
        // Until the pick's own has loaded, the first is still there.
        expect(behind()).toHaveLength(2);
        expect(behind()[0]).toBe(first);
        const won = behind()[1]!;
        expect(won.src).toContain("wide-1");
        expect(won).not.toHaveClass("blur-xl");
        fireEvent.load(won);
        expect(behind()).toEqual([won]);
    });

    it("goes straight to asking with one game", () => {
        const { onResult } = stage([HADES]);
        expect(
            screen.getByRole("heading", { name: "Play this one?" })
        ).toBeVisible();
        expect(screen.queryByRole("button", { name: /Spin/ })).toBeNull();
        expect(onResult).toHaveBeenLastCalledWith(HADES);
    });

    it("has nothing to spin without a game", () => {
        stage([]);
        expect(screen.getByRole("button", { name: "Spin" })).toBeDisabled();
    });
});
