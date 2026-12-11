import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import type { TrendingThread } from "@playrates/shared";
import { renderWithProviders } from "../../test/renderWithProviders";
import TrendingList from "./TrendingList";
import TrendingHero from "./TrendingHero";

/* A thread that only fills a quiet fortnight: busy once, nothing lately. */
const thread = (over: Partial<TrendingThread> = {}): TrendingThread => ({
    id: 1,
    title: "Best boss fight?",
    subject: {
        kind: "game",
        game: {
            id: 1,
            title: "Lanternfall",
            slug: "lanternfall",
            coverUrl: null,
            hasSexualContent: false,
        },
    },
    author: null,
    createdAt: "2026-10-01T00:00:00Z",
    lastActivityAt: "2026-10-20T00:00:00Z",
    messageCount: 42,
    contributorCount: 7,
    contributors: [],
    recentMessageCount: 0,
    rank: 1,
    activity: new Array<number>(14).fill(0),
    ...over,
});

describe("trending threads", () => {
    it("count every message in a card, not just the fortnight's", () => {
        renderWithProviders(<TrendingList threads={[thread()]} />);
        expect(screen.getByRole("listitem")).toHaveTextContent("42messages");
    });

    it("count every message on the leader too", () => {
        renderWithProviders(<TrendingHero thread={thread()} />);
        expect(screen.getByText("42")).toBeInTheDocument();
        expect(screen.getByText("messages")).toBeInTheDocument();
    });

    it("say message for one", () => {
        renderWithProviders(
            <TrendingList threads={[thread({ messageCount: 1 })]} />
        );
        expect(screen.getByRole("listitem")).toHaveTextContent("1message");
    });
});
