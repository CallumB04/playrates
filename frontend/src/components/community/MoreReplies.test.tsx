import { afterEach, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import MoreReplies from "./MoreReplies";

afterEach(() => vi.unstubAllGlobals());

it("watches again after a load that came and went between two draws", () => {
    const watched = vi.fn();
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            observe = watched;
            disconnect() {}
        }
    );
    const part = (from: number) => (
        <MoreReplies
            label="Show more replies"
            loading={false}
            failed={false}
            onPress={() => {}}
            onReach={() => {}}
            from={from}
        />
    );
    const { rerender } = render(part(13));
    expect(watched).toHaveBeenCalledTimes(1);
    // Never drawn as loading, but there's a new end to watch for.
    rerender(part(16));
    expect(watched).toHaveBeenCalledTimes(2);
});
