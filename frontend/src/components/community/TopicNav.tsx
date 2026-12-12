import { Link } from "react-router-dom";
import {
    THREAD_TOPICS,
    TOPIC_WORDS,
    topicPath,
    type ThreadTopic,
} from "@playrates/shared";
import { cn } from "../../lib/cn";
import { TopicIcon } from "./ThreadStats";

/** The topics, for threads that aren't about one game. */
const TopicNav = ({ current }: { current?: ThreadTopic }) => (
    <nav aria-label="Topics" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {THREAD_TOPICS.map((topic) => {
            const here = topic === current;
            return (
                <Link
                    key={topic}
                    to={topicPath(topic)}
                    aria-current={here ? "page" : undefined}
                    className={cn(
                        "flex min-h-11 items-center gap-2.5 rounded-md border px-3 py-2.5 text-label font-medium lift",
                        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
                        here
                            ? "border-brand/60 bg-brand-subtle text-content"
                            : "border-subtle bg-surface text-content-secondary hover:border-strong hover:bg-surface-hover hover:text-content"
                    )}
                >
                    <TopicIcon
                        topic={topic}
                        size={16}
                        className="shrink-0 text-brand-text"
                    />
                    <span className="min-w-0 leading-tight">
                        {TOPIC_WORDS[topic].name}
                    </span>
                </Link>
            );
        })}
    </nav>
);

export default TopicNav;
