import { beforeEach, describe, expect, it } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { PatchNote, PatchNoteDraft } from "@playrates/shared";
import { server } from "../../../test/msw/server";
import { renderWithProviders } from "../../../test/renderWithProviders";
import ToastStack from "../../feedback/ToastStack";
import PatchNoteDrafts from "./PatchNoteDrafts";

const URL = "http://localhost:3000/api/v1/admin/patch-note-drafts";

let drafts: PatchNoteDraft[];
let sent: { how: string; note: PatchNote | null }[];

beforeEach(() => {
    sent = [];
    drafts = [
        {
            id: 5,
            updatedAt: new Date().toISOString(),
            note: {
                title: "v1.3",
                intro: null,
                items: [{ kind: "feature", text: "Something new", link: null }],
                outro: null,
            },
        },
    ];
    server.use(
        http.get(URL, () => HttpResponse.json(drafts)),
        http.put(`${URL}/5`, async ({ request }) => {
            const note = (await request.json()) as PatchNote;
            sent.push({ how: "save", note });
            drafts = [{ ...drafts[0]!, note }];
            return HttpResponse.json(drafts[0]);
        }),
        http.post(`${URL}/5/publish`, async ({ request }) => {
            const note = (await request.json()) as PatchNote;
            sent.push({ how: "publish", note });
            drafts = [];
            return HttpResponse.json({}, { status: 201 });
        }),
        http.delete(`${URL}/5`, () => {
            sent.push({ how: "delete", note: null });
            drafts = [];
            return new HttpResponse(null, { status: 204 });
        })
    );
});

const open = async () => {
    renderWithProviders(
        <>
            <PatchNoteDrafts />
            <ToastStack />
        </>
    );
    await userEvent.click(await screen.findByRole("button", { name: "Open" }));
    return screen.getByLabelText("Title");
};

describe("PatchNoteDrafts", () => {
    it("saves a change without publishing it", async () => {
        await userEvent.type(await open(), " again");
        await userEvent.click(
            screen.getByRole("button", { name: "Save draft" })
        );
        expect(await screen.findByText("v1.3 again")).toBeInTheDocument();
        expect(sent.map((s) => s.how)).toEqual(["save"]);
    });

    it("publishes it as edited, and then it's no longer a draft", async () => {
        await userEvent.type(await open(), " mine");
        await userEvent.click(screen.getByRole("button", { name: "Publish" }));
        await waitFor(() =>
            expect(screen.queryByText("v1.3")).not.toBeInTheDocument()
        );
        expect(sent).toMatchObject([
            { how: "publish", note: { title: "v1.3 mine" } },
        ]);
    });

    it("asks before deleting one", async () => {
        renderWithProviders(
            <>
                <PatchNoteDrafts />
                <ToastStack />
            </>
        );
        await userEvent.click(
            await screen.findByRole("button", { name: "Delete" })
        );
        expect(sent).toEqual([]);
        await userEvent.click(
            within(await screen.findByRole("dialog")).getByRole("button", {
                name: "Delete",
            })
        );
        await waitFor(() => expect(sent).toHaveLength(1));
    });

    it("keeps what was written when it can't be saved or published", async () => {
        const fail = () => new HttpResponse(null, { status: 500 });
        server.use(
            http.put(`${URL}/5`, fail),
            http.post(`${URL}/5/publish`, fail)
        );
        const title = await open();
        await userEvent.type(title, "x");
        await userEvent.click(
            screen.getByRole("button", { name: "Save draft" })
        );
        expect(
            await screen.findByText("The draft didn’t save")
        ).toBeInTheDocument();
        await userEvent.click(screen.getByRole("button", { name: "Publish" }));
        expect(
            await screen.findByText("It didn’t publish")
        ).toBeInTheDocument();
        expect(title).toHaveValue("v1.3x");
    });
});
