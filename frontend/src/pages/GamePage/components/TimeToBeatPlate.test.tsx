import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TimeToBeatPlate from "./TimeToBeatPlate";

describe("TimeToBeatPlate", () => {
    it("pairs each of IGDB's times with its playstyle", () => {
        render(
            <TimeToBeatPlate
                times={{
                    hastily: 3,
                    normally: 4.5,
                    completely: null,
                    count: 12,
                }}
            />
        );
        const value = (term: string) =>
            screen.getByText(term).nextElementSibling?.textContent;
        expect(value("Rushed")).toBe("3h");
        expect(value("With extras")).toBe("4.5h");
        // No 100% time is a dash, not nought hours.
        expect(value("To 100%")).toBe("–");
        expect(screen.getByText("via IGDB")).toBeInTheDocument();
    });
});
