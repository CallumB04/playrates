import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TimeToBeatPlate from "./TimeToBeatPlate";

const times = { hastily: 3, normally: 4.5, completely: null, count: 12 };
const value = (term: string) =>
    screen.getByText(term).closest("dt")?.nextElementSibling?.textContent;

describe("TimeToBeatPlate", () => {
    it("names IGDB's times as players know them, in hours", () => {
        render(<TimeToBeatPlate times={times} />);
        expect(value("Main story")).toBe("3h");
        expect(value("Main + extras")).toBe("4.5h");
        // No 100% time is a dash, not nought hours.
        expect(value("Completionist")).toBe("–");
        expect(screen.getByText("12 players via IGDB")).toBeInTheDocument();
    });
});
