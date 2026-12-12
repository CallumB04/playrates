import { THREAD_TOPICS, type ThreadTopic } from "./schemas/community.js";

export interface TopicWords {
  /** The page's heading and the label on a thread about it. */
  name: string;
  /** Under the heading, and the line under a search result. */
  description: string;
}

/** Shared so the page the server sends and the one the app draws agree. */
export const TOPIC_WORDS: Record<ThreadTopic, TopicWords> = {
  general: {
    name: "General",
    description:
      "Threads about games that aren’t about one game: what you’re playing, what to play next, and lists of favourites.",
  },
  retro: {
    name: "Retro and collecting",
    description:
      "Old consoles, cartridges and boxes: what’s on your shelf, what you’re hunting for and how to keep it all running.",
  },
  lfg: {
    name: "Looking for group",
    description:
      "Find people to play with, for ranked, co-op, raids or a regular night in.",
  },
  parents: {
    name: "Parents",
    description:
      "Questions from parents about games: what suits which age, playing together and keeping it fun.",
  },
};

export const isThreadTopic = (value: unknown): value is ThreadTopic =>
  typeof value === "string" &&
  (THREAD_TOPICS as readonly string[]).includes(value);

export const topicPath = (topic: ThreadTopic): string =>
  `/community/topic/${topic}`;
