import {
    TOPIC_WORDS,
    type ThreadCategory,
    type ThreadSubject,
} from "@playrates/shared";

export const threadPath = (threadId: number) => `/community/thread/${threadId}`;

export const newThreadPath = (gameId?: number, topic?: string) =>
    gameId
        ? `/community/new?game=${gameId}`
        : topic
          ? `/community/new?topic=${topic}`
          : "/community/new";

/** Where the community's list of threads starts, below trending. */
export const THREADS_HASH = "#threads";

/** The community's list narrowed to one category, or all of the community. */
export const categoryPath = (category?: ThreadCategory) =>
    category ? `/community?topic=${category}${THREADS_HASH}` : "/community";

/** The community list narrowed to threads someone started or replied to. */
export const participantThreadsPath = (username: string) =>
    `/community?user=${encodeURIComponent(username)}`;

/** What a thread is about, in a word or a title. */
export const subjectLabel = (subject: ThreadSubject): string =>
    subject.kind === "game"
        ? subject.game.title
        : subject.kind === "topic"
          ? TOPIC_WORDS[subject.topic].name
          : "Patch notes";
