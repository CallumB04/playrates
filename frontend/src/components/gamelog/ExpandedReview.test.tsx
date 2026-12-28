import { useState } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
    fromPlainText,
    toPlainText,
    type RichTextDoc,
} from "@playrates/shared";
import { renderWithProviders } from "../../test/renderWithProviders";
import ExpandedReview from "./ExpandedReview";

// ProseMirror measures the selection, and jsdom has no layout to measure.
beforeAll(() => {
    const empty = () =>
        Object.assign([], { item: () => null }) as unknown as DOMRectList;
    Range.prototype.getClientRects ??= empty;
    Range.prototype.getBoundingClientRect ??= () => new DOMRect();
});

const Harness = ({ onClose = vi.fn() }: { onClose?: () => void }) => {
    const [doc, setDoc] = useState<RichTextDoc | null>(
        fromPlainText("Started strong")
    );
    return (
        <>
            <p data-testid="draft">{doc ? toPlainText(doc) : ""}</p>
            <p data-testid="first-block">{doc?.content[0]?.type}</p>
            <ExpandedReview
                gameTitle="Hades"
                value={doc}
                onChange={setDoc}
                placeholder="Write your review"
                controls={<span>Controls</span>}
                count={<span>14 / 5,000</span>}
                onClose={onClose}
            />
        </>
    );
};

describe("ExpandedReview", () => {
    it("opens on what's already written, with no way to add a picture", async () => {
        renderWithProviders(<Harness />);
        const field = await screen.findByRole("textbox", { name: "Review" });
        expect(field).toHaveTextContent("Started strong");
        expect(
            screen.queryByRole("button", { name: "Add a picture" })
        ).toBeNull();
    });

    it("writes straight into the editor's draft as it's formatted", async () => {
        renderWithProviders(<Harness />);
        await screen.findByRole("textbox", { name: "Review" });
        await userEvent.click(
            screen.getByRole("button", { name: "Heading 2" })
        );
        expect(screen.getByTestId("first-block")).toHaveTextContent("heading");
        expect(screen.getByTestId("draft")).toHaveTextContent("Started strong");
    });

    it("closes on Done", async () => {
        const onClose = vi.fn();
        renderWithProviders(<Harness onClose={onClose} />);
        await userEvent.click(screen.getByRole("button", { name: "Done" }));
        expect(onClose).toHaveBeenCalledOnce();
    });
});
