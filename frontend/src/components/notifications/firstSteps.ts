import type { FirstStep } from "@playrates/shared";
import { formatDayMonth, todayIsoDate } from "../../lib/format";

export interface FirstStepCopy {
    title: string;
    body?: string;
    label: string;
    /** Null for one that opens the log's own popup. */
    to: string | null;
}

/** The nudges of someone's first four weeks: what each says, and the place
 *  it's done. */
export const firstStepCopy = (step: FirstStep): FirstStepCopy => {
    switch (step.about) {
        case "rate":
            return {
                title: `What did you think of ${step.gameTitle}?`,
                label: "Rate it",
                to: null,
            };
        case "log":
            return {
                title:
                    step.games === 0
                        ? "What have you played?"
                        : "What else have you played?",
                body: "Old favourites count too.",
                label: "Add a game",
                to: "/library",
            };
        case "backlog":
            return {
                title: "What are you meaning to play?",
                body: "Your backlog keeps the games you haven’t got to yet.",
                label: "Add a game",
                to: "/library",
            };
        case "spin":
            return {
                title: "Can’t decide what to play?",
                body: `Let us pick one of the ${step.games} games in your backlog.`,
                label: "Pick my next game",
                to: "/me/games?type=backlog&edit=pick",
            };
        case "find":
            return {
                title: "Looking for something new?",
                body: "Your wishlist keeps the games you like the look of.",
                label: "Find a game",
                to: "/library",
            };
        case "wishlist":
            return {
                // By the day it's read: it may have come out since.
                title:
                    step.releaseDate > todayIsoDate()
                        ? `${step.gameTitle} comes out on ${formatDayMonth(step.releaseDate)}`
                        : `Have you played ${step.gameTitle} yet?`,
                body: "It’s on your wishlist.",
                label: "See the game",
                to: `/game/${step.gameId}`,
            };
        case "favourites":
            return {
                title: "Which games are your favourites?",
                body: "Pick up to 6 to show on your profile.",
                label: "Pick favourites",
                to: "/me#favourites",
            };
        case "review":
            return {
                title: `What made ${step.gameTitle} so good?`,
                label: "Write a review",
                to: null,
            };
        case "friends":
            return {
                title: "Know anyone here?",
                body: "Friends see what each other is playing.",
                label: "Find people",
                to: "/people",
            };
        case "look":
            return {
                title: "Give your profile a picture",
                body: "And a background from a game you love.",
                label: "Edit my profile",
                to: "/me?edit=profile",
            };
        case "lists":
            return {
                title: "What’s in your top ten?",
                body: "Put your games in a list, in any order you like.",
                label: "Make a list",
                to: "/me/lists",
            };
        case "tasks":
            return {
                title: "Fancy a new look?",
                body: "Weekly tasks earn tokens to spend in the shop.",
                label: "See my tasks",
                to: "/progress#tasks",
            };
    }
};
