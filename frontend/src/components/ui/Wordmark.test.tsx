import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import Wordmark from "./Wordmark";

it("reads as the site's name, though it is drawn", () => {
    render(
        <h1>
            <Wordmark />
        </h1>
    );
    expect(
        screen.getByRole("heading", { name: "PlayRates" })
    ).toBeInTheDocument();
});
