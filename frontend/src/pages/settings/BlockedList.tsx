import ProfilePicture from "../../components/ProfilePicture";
import Button from "../../components/ui/Button";
import { useNotify } from "../../contexts/NotificationContext";
import { useBlockActions, useBlocked } from "../../hooks/queries/useFriends";

/** Everyone you've blocked, each with a way back. */
const BlockedList = () => {
    const notify = useNotify();
    const { data: blocked, isLoading } = useBlocked();
    const { unblock } = useBlockActions();

    if (isLoading) return null;
    if (!blocked?.length) {
        return (
            <p className="text-body-sm text-content-secondary">
                You haven’t blocked anyone. You can block someone from the
                buttons on their profile.
            </p>
        );
    }

    return (
        <ul className="divide-y divide-subtle">
            {blocked.map(({ user }) => (
                <li
                    key={user.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                    <span className="flex min-w-0 items-center gap-3">
                        <ProfilePicture
                            variant="friendRow"
                            file={user.avatarUrl ?? ""}
                            username={user.username}
                            accent={user.accent}
                            link={false}
                        />
                        <span className="truncate font-medium text-content">
                            {user.username}
                        </span>
                    </span>
                    <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Unblock ${user.username}`}
                        disabled={unblock.isPending}
                        onClick={() =>
                            unblock.mutate(user.id, {
                                onSuccess: () =>
                                    notify(
                                        `Unblocked ${user.username}`,
                                        "success"
                                    ),
                                onError: () =>
                                    notify(
                                        "That didn’t work. Try again.",
                                        "error"
                                    ),
                            })
                        }
                        className="max-sm:min-h-11"
                    >
                        Unblock
                    </Button>
                </li>
            ))}
        </ul>
    );
};

export default BlockedList;
