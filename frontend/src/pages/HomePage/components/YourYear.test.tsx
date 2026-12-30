import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { UserStats } from "@playrates/shared";
import { buildGameLog } from "../../../test/msw/handlers";
import YourYear from "./YourYear";

const year = new Date().getFullYear();
const stats = (extra: Partial<UserStats> = {}) =>
    ({
        gameCount: 14,
        hoursPlayed: 212,
        averageRating: 8.1,
        byStatus: {},
        ...extra,
    }) as UserStats;

describe("YourYear", () => {
    it("gives the year in three figures and its months", () => {
        render(
            <YourYear
                logs={[buildGameLog({ finishDate: `${year}-03-02` })]}
                stats={stats()}
            />
        );
        expect(
            screen.getByRole("region", { name: `Your ${year}` })
        ).toHaveTextContent(/games played14.*212.*8\.10/);
        expect(screen.getByTitle("1 in March")).toBeInTheDocument();
    });

    it("isn't there until the year has a game in it", () => {
        const { container } = render(
            <YourYear logs={[]} stats={stats({ gameCount: 0 })} />
        );
        expect(container).toBeEmptyDOMElement();
    });

    it("leaves out hours and a rating nobody has given", () => {
        render(
            <YourYear
                logs={[]}
                stats={stats({ hoursPlayed: 0, averageRating: null })}
            />
        );
        expect(screen.queryByText("average rating")).not.toBeInTheDocument();
        expect(screen.queryByText("played")).not.toBeInTheDocument();
    });
});
