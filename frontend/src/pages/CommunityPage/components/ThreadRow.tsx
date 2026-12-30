import { Link } from "react-router-dom";
import type { ThreadCard } from "@playrates/shared";
import ContributorStack from "../../../components/community/ContributorStack";
import { subjectLabel, threadPath } from "../../../components/community/paths";
import {
    subjectArt,
    topicCover,
} from "../../../components/community/subjectArt";
import GameCover from "../../../components/game/GameCover";
import ProfilePicture from "../../../components/ProfilePicture";
import { cn } from "../../../lib/cn";
import { relativeTime } from "../../../lib/format";
import { unbroken } from "../lib/unbroken";
import MessageCount from "./MessageCount";

/** A thread as something someone said: who, in their own first lines, with
 *  what it's about beside it. The whole row is the link. */
const ThreadRow = ({ thread }: { thread: ThreadCard }) => {
    const { author, subject } = thread;
    const answered = thread.messageCount > 1;
    return (
        <article className="group relative flex gap-4 rounded-md has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-8 has-[a:focus-visible]:outline-brand sm:gap-7">
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center gap-2.5 text-body-sm">
                    <span className="shrink-0 [&>*]:size-8">
                        <ProfilePicture
                            variant="nav"
                            username={author?.username ?? "?"}
                            file={author?.avatarUrl ?? ""}
                            accent={author?.accent}
                            link={false}
                        />
                    </span>
                    <span className="truncate font-semibold text-content">
                        {author?.username ?? "Deleted account"}
                    </span>
                    <span className="shrink-0 text-content-muted">
                        {relativeTime(thread.createdAt)}
                    </span>
                </div>
                <h3 className="mt-2.5 line-clamp-4 font-display text-heading text-pretty text-content group-hover:text-brand-text sm:line-clamp-3 sm:text-section">
                    <Link
                        to={threadPath(thread.id)}
                        className="outline-none before:absolute before:inset-0 before:content-['']"
                    >
                        {unbroken(thread.title)}
                    </Link>
                </h3>
                {thread.excerpt && (
                    <p className="mt-1.5 line-clamp-3 text-body text-pretty text-content-secondary sm:line-clamp-2">
                        {thread.excerpt}
                    </p>
                )}
                <div className="mt-3 flex min-h-8 min-w-0 items-center gap-3 text-body-sm text-content-secondary">
                    {answered && (
                        <ContributorStack
                            contributors={thread.contributors}
                            total={thread.contributorCount}
                        />
                    )}
                    <MessageCount count={thread.messageCount} />
                    {answered && (
                        <span className="shrink-0">
                            active {relativeTime(thread.lastActivityAt)}
                        </span>
                    )}
                    <span
                        className={cn(
                            "min-w-0 truncate",
                            // The faces fill a phone's row, and the cover
                            // names the game.
                            answered && "max-sm:hidden"
                        )}
                    >
                        {subjectLabel(subject)}
                    </span>
                </div>
            </div>
            <GameCover
                coverUrl={
                    subjectArt(thread).cover || topicCover("general", thread.id)
                }
                title={subjectLabel(subject)}
                sizes="120px"
                className="aspect-3/4 w-[84px] shrink-0 self-start rounded-sm shadow-cover sm:w-[120px] sm:rounded-md"
            />
        </article>
    );
};

export default ThreadRow;
