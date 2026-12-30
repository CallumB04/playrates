import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AdminGiveaway } from "@playrates/shared";
import {
    fetchAdminGiveaway,
    fetchGiveaway,
    fetchMyTickets,
    queryKeys,
} from "../../api";
import { useAuth } from "../../contexts/AuthContext";

const FIVE_MINUTES = 5 * 60_000;

export const useGiveaway = (enabled = true) =>
    useQuery({
        queryKey: queryKeys.events.giveaway,
        queryFn: fetchGiveaway,
        staleTime: FIVE_MINUTES,
        enabled,
    });

/** The giveaway while it's on, for the places that mention it beside
 *  inviting friends. Read off its own dates, so every mention goes the
 *  moment it ends. */
export const useLiveGiveaway = (enabled = true) => {
    const { data: event } = useGiveaway(enabled);
    if (!event?.giveaway || !event.endsAt) return null;
    const now = Date.now();
    const live =
        now >= Date.parse(event.startsAt) && now < Date.parse(event.endsAt);
    return live ? { event, giveaway: event.giveaway } : null;
};

export const useMyTickets = (slug: string | undefined) => {
    const { user } = useAuth();
    return useQuery({
        queryKey: queryKeys.events.tickets(slug ?? ""),
        queryFn: () => fetchMyTickets(slug!),
        enabled: !!slug && !!user,
    });
};

/** The giveaway a friend you invite gets you a ticket in: nothing unless
 *  one's on and you're in its draw. */
export const useTicketOffer = () => {
    const live = useLiveGiveaway();
    const { data: mine } = useMyTickets(live?.event.slug);
    return mine && !mine.excluded ? live : null;
};

export const useAdminGiveaway = (id: number) =>
    useQuery({
        queryKey: queryKeys.admin.giveaway(id),
        queryFn: () => fetchAdminGiveaway(id),
    });

export const useAdminGiveawayChange = <T>(
    id: number,
    change: (input: T) => Promise<AdminGiveaway>
) => {
    const client = useQueryClient();
    return useMutation({
        mutationFn: change,
        onSuccess: (giveaway) => {
            client.setQueryData(queryKeys.admin.giveaway(id), giveaway);
            void client.invalidateQueries({ queryKey: queryKeys.events.all });
        },
    });
};
