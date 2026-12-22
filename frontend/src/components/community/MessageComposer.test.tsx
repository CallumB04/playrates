import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { RichTextDoc } from "@playrates/shared";
import { ApiError } from "../../api";
import { renderWithProviders } from "../../test/renderWithProviders";
import ToastStack from "../feedback/ToastStack";
import MessageComposer from "./MessageComposer";

// jsdom can't type into Tiptap; what's sent is all that matters here.
vi.mock("./LazyRichTextEditor", () => ({ default: () => null }));

const written: RichTextDoc = {
    type: "doc",
    content: [
        { type: "paragraph", content: [{ type: "text", text: "Agreed" }] },
    ],
};

const send = async (error: Error) => {
    renderWithProviders(
        <>
            <MessageComposer
                onSubmit={() => Promise.reject(error)}
                submitLabel="Send"
                label="Reply"
                initial={written}
            />
            <ToastStack />
        </>
    );
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
};

describe("MessageComposer", () => {
    it("never shows a server's own error to a member", async () => {
        await send(new ApiError("Request failed with status code 502", 502));
        expect(await screen.findByText("That didn’t send")).toBeInTheDocument();
    });

    it("says why when the message was turned down", async () => {
        await send(new ApiError("This thread is closed", 422));
        expect(
            await screen.findByText("This thread is closed")
        ).toBeInTheDocument();
    });
});
