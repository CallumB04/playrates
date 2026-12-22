import {
  THREAD_CATEGORIES,
  THREAD_TOPICS,
  type ThreadCategory,
  type ThreadTopic,
} from "./schemas/community.js";

export interface TopicWords {
  /** The filter's option, the page's title and the label on its threads. */
  name: string;
  /** The line under a search result. */
  description: string;
}

/** Shared so the page the server sends and the one the app draws agree. */
export const TOPIC_WORDS: Record<ThreadCategory, TopicWords> = {
  games: {
    name: "Games",
    description:
      "Threads about games on PlayRates: what to play next, what people thought of the ending, and everything in between.",
  },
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
};

export const isThreadTopic = (value: unknown): value is ThreadTopic =>
  typeof value === "string" &&
  (THREAD_TOPICS as readonly string[]).includes(value);

export const isThreadCategory = (value: unknown): value is ThreadCategory =>
  typeof value === "string" &&
  (THREAD_CATEGORIES as readonly string[]).includes(value);

export const topicPath = (topic: ThreadCategory): string =>
  `/community/topic/${topic}`;
