import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useBackdropShown } from "../../lib/heroTone";
import PageBackdrop from "./PageBackdrop";

const Bar = () => <p>{useBackdropShown() ? "no bar" : "bar"}</p>;

describe("PageBackdrop", () => {
    it("takes the header's bar away while its picture is there", () => {
        const { rerender } = render(
            <>
                <Bar />
                <PageBackdrop url="https://example.com/art.jpg" />
            </>
        );
        expect(screen.getByText("no bar")).toBeInTheDocument();
        rerender(<Bar />);
        expect(screen.getByText("bar")).toBeInTheDocument();
    });

    it("leaves the bar where a page has no picture", () => {
        render(
            <>
                <Bar />
                <PageBackdrop url={null} />
            </>
        );
        expect(screen.getByText("bar")).toBeInTheDocument();
    });
});
