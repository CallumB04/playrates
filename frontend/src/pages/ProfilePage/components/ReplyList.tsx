import { useMemberReplies } from "../../../hooks/queries/useCommunity";
import { usePagination } from "../../../hooks/usePagination";
import { TextSkeleton } from "../../../components/ui/Skeleton";
import ReplyRow from "./ReplyRow";
import ListFoot from "./ListFoot";
import { NoReplies } from "./ListEmpty";
import { usePageParam } from "../lib/usePageParam";

export const REPLIES_PER_PAGE = 6;

interface ReplyListProps {
    username: string;
    isOwner: boolean;
    canSee: boolean;
}

/** Everything they've said in the community, newest first. */
const ReplyList = ({ username, isOwner, canSee }: ReplyListProps) => {
    const [page, setPage] = usePageParam();
    const { data, isLoading } = useMemberReplies(username, {
        page,
        limit: REPLIES_PER_PAGE,
        enabled: canSee,
    });
    const replies = data?.data ?? [];

    const pagination = usePagination({
        total: data?.meta.total ?? 0,
        perPage: REPLIES_PER_PAGE,
        page,
        onPageChange: setPage,
    });

    if (!isLoading && canSee && replies.length === 0)
        return <NoReplies isOwner={isOwner} />;

    return (
        <>
            <div className="flex flex-col *:border-b *:border-subtle">
                {isLoading || !canSee ? (
                    <div className="px-2 py-3">
                        <TextSkeleton lines={8} />
                    </div>
                ) : (
                    replies.map((reply) => (
                        <ReplyRow key={reply.id} reply={reply} />
                    ))
                )}
            </div>
            <ListFoot pagination={pagination} />
        </>
    );
};

export default ReplyList;
