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

it("gives the P the letters’ colour, so the name never reads as layRates", () => {
    const { container, rerender } = render(<Wordmark />);
    expect(container.querySelector("svg")).toHaveClass("logo-in-name");
    rerender(<Wordmark onMedia drawn />);
    expect(container.querySelector("svg")).toHaveClass("logo-in-name");
});
