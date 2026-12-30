import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { FriendRelation } from "@playrates/shared";
import {
    acceptFriendRequest,
    fetchFriendActivity,
    fetchGameFans,
    fetchTasteMatches,
    fetchSharedPlayers,
    fetchPeople,
    fetchMyFriends,
    fetchUserFriends,
    queryKeys,
    removeFriendship,
    sendFriendRequest,
} from "../../api";
import {
    blockUser,
    fetchBlocked,
    fetchNewMembers,
    unblockUser,
} from "../../api/endpoints/social";
import { useAuth } from "../../contexts/AuthContext";

export const useMyFriends = () => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.mine,
        queryFn: () => fetchMyFriends(),
        enabled: !!user,
    });
};

export const useFriendActivity = (limit: number) => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.activity,
        queryFn: () => fetchFriendActivity(limit),
        enabled: !!user,
        staleTime: 60_000,
    });
};

/** The People page: who plays and rates like you, and who's new. */
export const usePeople = () => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.people,
        queryFn: fetchPeople,
        enabled: !!user,
        staleTime: 5 * 60_000,
    });
};

/** Who plays what you play: games logged in common. */
export const useSharedPlayers = () => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.shared,
        queryFn: fetchSharedPlayers,
        enabled: !!user,
        staleTime: 5 * 60_000,
    });
};

/** Who joined this week and can be seen: a newcomer's first day has people
 *  in it before anything is shared. */
export const useNewMembers = () => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.newMembers,
        queryFn: fetchNewMembers,
        enabled: !!user,
        staleTime: 5 * 60_000,
    });
};

export const useTasteMatches = () => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.matches,
        queryFn: fetchTasteMatches,
        enabled: !!user,
        staleTime: 5 * 60_000,
    });
};

export const useGameFans = (gameId: number) =>
    useQuery({
        queryKey: queryKeys.friends.fans(gameId),
        queryFn: () => fetchGameFans(gameId),
        staleTime: 5 * 60_000,
    });

export const useUserFriends = (username: string, enabled = true) =>
    useQuery({
        queryKey: queryKeys.friends.byUsername(username),
        queryFn: () => fetchUserFriends(username),
        enabled: enabled && !!username,
    });

/** Each action invalidates the friends queries, so callers never refetch. */
export const useFriendRelation = (targetUserId: string | undefined) => {
    const queryClient = useQueryClient();
    const { user } = useAuth();
    const { data: friends } = useMyFriends();

    const relation: FriendRelation | null = useMemo(() => {
        if (!targetUserId || !friends) return null;
        return (
            friends.find((edge) => edge.user.id === targetUserId)?.status ??
            null
        );
    }, [friends, targetUserId]);

    const invalidate = () => {
        queryClient.invalidateQueries({ queryKey: ["friends"] });
        /* Notifications carry the relation live, so a request answered
           anywhere has to re-read the inbox rows that quote it. */
        queryClient.invalidateQueries({
            queryKey: queryKeys.notifications.all,
        });
    };

    const send = useMutation({
        mutationFn: () => sendFriendRequest(targetUserId!),
        onSuccess: invalidate,
    });

    const accept = useMutation({
        mutationFn: () => acceptFriendRequest(targetUserId!),
        onSuccess: invalidate,
    });

    // declines, cancels or unfriends, depending on the current status
    const remove = useMutation({
        mutationFn: () => removeFriendship(targetUserId!),
        onSuccess: invalidate,
    });

    return {
        relation,
        isSelf: !!user && user.id === targetUserId,
        isPending: send.isPending || accept.isPending || remove.isPending,
        send,
        accept,
        remove,
    };
};

export const useBlocked = (enabled = true) => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.friends.blocked,
        queryFn: fetchBlocked,
        enabled: enabled && !!user,
    });
};

const NOBODY: ReadonlySet<string> = new Set();

/**
 * Who you've blocked, for an answer the CDN keeps for everyone, which can't
 * leave them out itself. Undefined until it's known, so nobody shows for a
 * moment first. It can't say who blocked you: that would give them away.
 */
export const useBlockedIds = (
    needed = true
): ReadonlySet<string> | undefined => {
    const { user } = useAuth();
    const { data } = useQuery({
        queryKey: queryKeys.friends.blocked,
        queryFn: fetchBlocked,
        enabled: needed && !!user,
        // Blocking and unblocking refresh it, so this only has to catch
        // another device: a call per game page would be a waste.
        staleTime: 60 * 60_000,
        gcTime: Infinity,
    });
    return useMemo(
        () => (user ? data && new Set(data.map((b) => b.user.id)) : NOBODY),
        [user, data]
    );
};

/** Blocking touches everywhere people are shown, so each change re-reads
 *  what's on the page and drops what isn't: a page gone back to mustn't
 *  open on who was just blocked. */
export const useBlockActions = () => {
    const queryClient = useQueryClient();
    const invalidate = () => {
        for (const queryKey of [
            ["friends"],
            ["profiles"],
            ["reviews"],
            ["community"],
            queryKeys.lists.all,
            queryKeys.gaming25.all,
            ["progress", "site-board"],
            ["events", "leaderboard"],
            queryKeys.notifications.all,
        ]) {
            queryClient.removeQueries({ queryKey, type: "inactive" });
            void queryClient.invalidateQueries({ queryKey });
        }
    };
    return {
        block: useMutation({ mutationFn: blockUser, onSuccess: invalidate }),
        unblock: useMutation({
            mutationFn: unblockUser,
            onSuccess: invalidate,
        }),
    };
};
