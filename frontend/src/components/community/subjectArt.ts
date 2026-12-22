import type { ThreadCard, ThreadTopic } from "@playrates/shared";

// Files rather than inlined, so the pictures stay out of the scripts.
const COVERS = import.meta.glob<string>("../../assets/threads/*.svg", {
    eager: true,
    query: "?no-inline",
    import: "default",
});

/** How many covers each topic has. */
const PER_TOPIC = 3;

/** A drawn cover for a thread with no game. Picked by the thread, so its
 *  cover never changes and a list of one topic isn't one picture repeated. */
export const topicCover = (topic: ThreadTopic, threadId: number): string =>
    COVERS[`../../assets/threads/${topic}-${(threadId % PER_TOPIC) + 1}.svg`] ??
    "";

interface SubjectArt {
    /** Beside the thread: its game's cover, or its topic's. */
    cover: string | null;
    /** Behind it on a card. */
    backdrop: string | null;
}

/** The pictures for what a thread is about. The patch notes have none. */
export const subjectArt = ({
    id,
    subject,
}: Pick<ThreadCard, "id" | "subject">): SubjectArt => {
    if (subject.kind === "game") {
        const { coverUrl, artworkUrl } = subject.game;
        return { cover: coverUrl, backdrop: artworkUrl ?? coverUrl };
    }
    if (subject.kind === "topic") {
        const cover = topicCover(subject.topic, id);
        return { cover, backdrop: cover };
    }
    return { cover: null, backdrop: null };
};
