import { Link } from "react-router-dom";
import { MessageSquare, Users } from "lucide-react";
import type { MemberReply } from "@playrates/shared";
import ContributorStack from "../../../components/community/ContributorStack";
import { subjectLabel, threadPath } from "../../../components/community/paths";
import { subjectArt } from "../../../components/community/subjectArt";
import GameCover from "../../../components/game/GameCover";
import {
    formatCount,
    formatMessageCount,
    plural,
    relativeTime,
} from "../../../lib/format";

/** One thing somebody has said, under the thread they said it in. */
const ReplyRow = ({
    reply: { id, thread, isOpening, excerpt, createdAt },
}: {
    reply: MemberReply;
}) => (
    // Straight to the reply, not just to its thread.
    <Link
        to={`${threadPath(thread.id)}#message-${id}`}
        className="group flex gap-4 rounded-md py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:gap-5"
    >
        <GameCover
            sizes="64px"
            coverUrl={subjectArt(thread).cover}
            title={subjectLabel(thread.subject)}
            className="aspect-3/4 w-14 shrink-0 self-start rounded-sm shadow-cover sm:w-16"
        />

        <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-display text-name text-content group-hover:text-brand-text">
                {thread.title}
            </span>
            <span className="mt-1 flex items-center gap-x-4 text-body-sm text-content-muted">
                <span>
                    {isOpening ? "Started this thread " : "Replied "}
                    {relativeTime(createdAt)}
                </span>
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                    <MessageSquare size={14} aria-hidden />
                    {formatMessageCount(thread.messageCount)}{" "}
                    {plural(thread.messageCount, "message")}
                </span>
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                    <Users size={14} aria-hidden />
                    {formatCount(thread.contributorCount)}{" "}
                    {plural(thread.contributorCount, "person", "people")}
                </span>
            </span>
            {excerpt && (
                <span className="mt-3 line-clamp-4 text-body leading-7 text-content-secondary sm:line-clamp-3">
                    {excerpt}
                </span>
            )}
        </span>

        <ContributorStack
            contributors={thread.contributors}
            total={thread.contributorCount}
            className="hidden shrink-0 self-center sm:flex"
        />
    </Link>
);

export default ReplyRow;
