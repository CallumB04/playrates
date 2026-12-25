import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AwardPicks, EventDetail, ShowcaseHype } from "@playrates/shared";
import {
    fetchAdminEvent,
    fetchAdminEvents,
    fetchCurrentEvent,
    fetchEvent,
    fetchEvents,
    fetchGameEvents,
    fetchAwardLeaderboard,
    fetchMyHype,
    fetchMyPicks,
    queryKeys,
    setMyHype,
    setMyPick,
} from "../../api";
import { picksWith, withHype, withPick } from "../../lib/events";

const FIVE_MINUTES = 5 * 60_000;

export const useEvents = () =>
    useQuery({
        queryKey: queryKeys.events.list,
        queryFn: fetchEvents,
        staleTime: FIVE_MINUTES,
    });

export const useCurrentEvent = () =>
    useQuery({
        queryKey: queryKeys.events.current,
        queryFn: fetchCurrentEvent,
        staleTime: FIVE_MINUTES,
    });

export const useEvent = (slug: string) =>
    useQuery({
        queryKey: queryKeys.events.bySlug(slug),
        queryFn: () => fetchEvent(slug),
        enabled: !!slug,
    });

export const useGameEvents = (gameId: number) =>
    useQuery({
        queryKey: queryKeys.events.forGame(gameId),
        queryFn: () => fetchGameEvents(gameId),
        enabled: Number.isFinite(gameId) && gameId > 0,
        staleTime: FIVE_MINUTES,
    });

/** Who called the most winners. Asked again every minute while the show
 *  is on, as the winners come in. */
export const useAwardLeaderboard = (
    slug: string,
    enabled: boolean,
    live: boolean
) =>
    useQuery({
        queryKey: queryKeys.events.leaderboard(slug),
        queryFn: () => fetchAwardLeaderboard(slug),
        enabled: !!slug && enabled,
        refetchInterval: live ? 60_000 : false,
    });

export const useMyHype = (slug: string, signedIn: boolean) =>
    useQuery({
        queryKey: queryKeys.events.hype(slug),
        queryFn: () => fetchMyHype(slug),
        enabled: !!slug && signedIn,
    });

/* Picks and hype are pressed in a run, and every answer is the whole set.
   Sent one at a time so they're answered in order, and only the last answer
   is shown: an earlier one lacks what was pressed since. */
const useRunOf = (name: string, slug: string) => {
    const client = useQueryClient();
    const mutationKey = ["events", name, slug];
    return {
        client,
        options: { mutationKey, scope: { id: mutationKey.join("-") } },
        // The one settling still counts as running.
        isLast: () => client.isMutating({ mutationKey }) <= 1,
    };
};

/** Hype shows straight away, the count moving with it, and is put back if
 *  it fails. */
export const useSetHype = (slug: string) => {
    const { client, options, isLast } = useRunOf("hype", slug);
    const hypeKey = queryKeys.events.hype(slug);
    const eventKey = queryKeys.events.bySlug(slug);
    const show = (revealId: number, on: boolean) => {
        const hype = client.getQueryData<ShowcaseHype>(hypeKey) ?? [];
        if (hype.includes(revealId) === on) return false;
        client.setQueryData<ShowcaseHype>(
            hypeKey,
            on ? [...hype, revealId] : hype.filter((id) => id !== revealId)
        );
        client.setQueryData<EventDetail>(
            eventKey,
            (event) => event && withHype(event, revealId, on)
        );
        return true;
    };
    return useMutation({
        ...options,
        mutationFn: ({ revealId, on }: { revealId: number; on: boolean }) =>
            setMyHype(slug, revealId, on),
        onMutate: async ({ revealId, on }) => {
            await client.cancelQueries({ queryKey: hypeKey });
            return { changed: show(revealId, on) };
        },
        onError: (_error, { revealId, on }, context) => {
            // Its own change alone, so the others in the run stay.
            if (context?.changed) show(revealId, !on);
            if (isLast()) {
                void client.invalidateQueries({ queryKey: hypeKey });
            }
        },
        onSuccess: (hype) => {
            if (isLast()) client.setQueryData(hypeKey, hype);
        },
    });
};

export const useMyPicks = (slug: string, signedIn: boolean) =>
    useQuery({
        queryKey: queryKeys.events.picks(slug),
        queryFn: () => fetchMyPicks(slug),
        enabled: !!slug && signedIn,
    });

type PickChange = { categoryId: number; nomineeId: number | null };

/**
 * A pick shows straight away, the crowd's numbers moving with it, and is put
 * back if it fails. The counts aren't fetched again after: the server's are
 * cached for a minute, so they would only undo the step just shown.
 */
export const useSetPick = (slug: string) => {
    const { client, options, isLast } = useRunOf("pick", slug);
    const picksKey = queryKeys.events.picks(slug);
    const eventKey = queryKeys.events.bySlug(slug);
    const picksNow = () => client.getQueryData<AwardPicks>(picksKey) ?? {};
    const show = (categoryId: number, nomineeId: number | null) => {
        const picks = picksNow();
        client.setQueryData(picksKey, picksWith(picks, categoryId, nomineeId));
        client.setQueryData<EventDetail>(
            eventKey,
            (event) => event && withPick(event, picks, categoryId, nomineeId)
        );
    };
    return useMutation({
        ...options,
        mutationFn: ({ categoryId, nomineeId }: PickChange) =>
            setMyPick(slug, categoryId, nomineeId),
        onMutate: async ({ categoryId, nomineeId }) => {
            await client.cancelQueries({ queryKey: picksKey });
            const before = picksNow()[categoryId] ?? null;
            show(categoryId, nomineeId);
            return { before };
        },
        onError: (_error, { categoryId, nomineeId }, context) => {
            // Its own category alone, and not over a pick made there since.
            if (context && (picksNow()[categoryId] ?? null) === nomineeId) {
                show(categoryId, context.before);
            }
            if (isLast()) {
                void client.invalidateQueries({ queryKey: picksKey });
            }
        },
        onSuccess: (picks) => {
            if (isLast()) client.setQueryData(picksKey, picks);
        },
    });
};

/* Admin. Every change answers with the whole event, which becomes the
   editor's copy at once; the public views are refetched after. */

export const useAdminEvents = () =>
    useQuery({
        queryKey: queryKeys.admin.events,
        queryFn: fetchAdminEvents,
    });

export const useAdminEvent = (id: number | null) =>
    useQuery({
        queryKey: queryKeys.admin.event(id ?? 0),
        queryFn: () => fetchAdminEvent(id!),
        enabled: id !== null,
    });

export const useAdminEventChange = <T>(
    change: (input: T) => Promise<EventDetail>
) => {
    const client = useQueryClient();
    return useMutation({
        mutationFn: change,
        onSuccess: (event) => {
            client.setQueryData(queryKeys.admin.event(event.id), event);
            void client.invalidateQueries({ queryKey: queryKeys.admin.events });
            void client.invalidateQueries({ queryKey: queryKeys.events.all });
        },
    });
};
