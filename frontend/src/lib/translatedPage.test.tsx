import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { surviveTranslation } from "./translatedPage";

const { insertBefore, removeChild } = Node.prototype;

const Saved = ({ saved, note = true }: { saved: boolean; note?: boolean }) => (
    <p data-testid="line">
        {saved && <b>Yes</b>}
        {note && "In your list"}
    </p>
);

/** As a translator does: the text goes inside elements of its own, moved
 *  there or replaced by a copy. */
const translate = (el: HTMLElement, how: "moved" | "replaced") => {
    const text = [...el.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)!;
    const outer = document.createElement("font");
    const inner = document.createElement("font");
    text.replaceWith(outer);
    outer.append(inner);
    inner.append(how === "moved" ? text : "Dans ta liste");
};

describe("surviveTranslation", () => {
    beforeEach(() => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);
    });
    afterEach(() => {
        Object.assign(Node.prototype, { insertBefore, removeChild });
        vi.restoreAllMocks();
    });

    it("is needed: React throws when it adds beside translated text", () => {
        const { rerender } = render(<Saved saved={false} />);
        translate(screen.getByTestId("line"), "replaced");
        expect(() => rerender(<Saved saved />)).toThrow();
    });

    it("adds an element before text that was moved", () => {
        surviveTranslation();
        const { rerender } = render(<Saved saved={false} />);
        translate(screen.getByTestId("line"), "moved");
        rerender(<Saved saved />);
        expect(screen.getByTestId("line")).toHaveTextContent(
            /^YesIn your list$/
        );
    });

    it("still adds an element when the text was replaced", () => {
        surviveTranslation();
        const { rerender } = render(<Saved saved={false} />);
        translate(screen.getByTestId("line"), "replaced");
        rerender(<Saved saved />);
        expect(screen.getByText("Yes")).toBeInTheDocument();
    });

    it("takes the translator's element away with the text in it", () => {
        surviveTranslation();
        const { rerender } = render(<Saved saved />);
        translate(screen.getByTestId("line"), "moved");
        rerender(<Saved saved note={false} />);
        expect(screen.getByTestId("line")).toHaveTextContent(/^Yes$/);
    });

    it("doesn't throw when the text to remove is already gone", () => {
        surviveTranslation();
        const { rerender } = render(<Saved saved />);
        translate(screen.getByTestId("line"), "replaced");
        expect(() => rerender(<Saved saved note={false} />)).not.toThrow();
    });

    it("changes nothing on a page nobody translated", () => {
        surviveTranslation();
        const { rerender } = render(<Saved saved={false} />);
        rerender(<Saved saved />);
        expect(screen.getByTestId("line")).toHaveTextContent(
            /^YesIn your list$/
        );
        rerender(<Saved saved note={false} />);
        expect(screen.getByTestId("line")).toHaveTextContent(/^Yes$/);
    });
});
