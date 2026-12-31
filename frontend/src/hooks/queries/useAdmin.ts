import {
    keepPreviousData,
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from "@tanstack/react-query";
import type {
    AdminAttention,
    AdminMetric,
    AdminPullInput,
    AdminRange,
    GameEventGroup,
    EmailMessageGroup,
    ReportStatus,
    ResolveReportInput,
    SendAnnouncementInput,
} from "@playrates/shared";
import {
    fetchAdminActivityRun,
    fetchAdminActivityRuns,
    fetchAdminActivityCounts,
    dismissJobFailure,
    fetchAdminAttention,
    fetchAdminWrapped,
    fetchAdminWrappedAudience,
    publishWrapped,
    fetchAdminGameEvents,
    fetchAdminEmailMessages,
    fetchAdminGlance,
    fetchAdminHealth,
    fetchAdminMetric,
    fetchAdminOverview,
    fetchAdminProgress,
    fetchAdminStaying,
    fetchAdminUser,
    fetchAdminUsers,
    fetchAdminOnboarding,
    fetchAdminWelcome,
    fetchWelcomePath,
    fetchDatabaseTables,
    fetchAdminReports,
    resolveReport,
    fetchAnnouncements,
    fetchAdminPatchNotes,
    fetchEmailAudience,
    fetchEmailStats,
    announcePatchNote,
    sendTestPatchNote,
    fetchIgdbUsage,
    fetchServerErrors,
    fetchClientErrors,
    importAdminGame,
    pullAdminGames,
    queryKeys,
    resyncAdminGame,
    retractAnnouncement,
    searchAdminGames,
    sendAnnouncement,
    sendTestAnnouncement,
    setAdminGameTrending,
    type AdminActivityFilters,
    type AdminActivityScope,
    type AdminUsersFilters,
    type PatchNoteSend,
} from "../../api";

/* Every hook here is only mounted inside the admin area, which is only
   rendered for the admin; the API refuses anyone else regardless. */

export const useAdminProgress = () =>
    useQuery({
        queryKey: queryKeys.admin.progress,
        queryFn: fetchAdminProgress,
    });

export const useAdminStaying = (range: AdminRange) =>
    useQuery({
        queryKey: queryKeys.admin.staying(range),
        queryFn: () => fetchAdminStaying(range),
        placeholderData: keepPreviousData,
    });

export const useAdminOnboarding = (range: AdminRange) =>
    useQuery({
        queryKey: queryKeys.admin.onboarding(range),
        queryFn: () => fetchAdminOnboarding(range),
        placeholderData: keepPreviousData,
    });

/** The welcome there was before v1.2.2. */
export const useAdminWelcome = (range: AdminRange) =>
    useQuery({
        queryKey: queryKeys.admin.welcome(range),
        queryFn: () => fetchAdminWelcome(range),
        placeholderData: keepPreviousData,
    });

/** One member's way through the welcome. Null for one from before it was
 *  kept. */
export const useWelcomePath = (userId: string) =>
    useQuery({
        queryKey: queryKeys.admin.welcomePath(userId),
        queryFn: () => fetchWelcomePath(userId),
    });

export const useAdminOverview = (range: AdminRange) =>
    useQuery({
        queryKey: queryKeys.admin.overview(range),
        queryFn: () => fetchAdminOverview(range),
        // switching range keeps the last chart up rather than flashing empty
        placeholderData: keepPreviousData,
    });

export const useAdminMetric = (metric: AdminMetric | null, range: AdminRange) =>
    useQuery({
        queryKey: queryKeys.admin.metric(metric ?? "", range),
        queryFn: () => fetchAdminMetric(metric!, range),
        enabled: metric !== null,
    });

export const useAdminActivityCounts = (scope: AdminActivityScope) =>
    useQuery({
        queryKey: queryKeys.admin.activityCounts({ ...scope }),
        queryFn: () => fetchAdminActivityCounts(scope),
        placeholderData: keepPreviousData,
    });

export const useAdminActivityRun = (
    latestId: number,
    { gameId, period }: AdminActivityScope,
    enabled: boolean
) =>
    useInfiniteQuery({
        queryKey: queryKeys.admin.activityRun(latestId, { gameId, period }),
        queryFn: ({ pageParam }) =>
            fetchAdminActivityRun(latestId, { gameId, period }, pageParam),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
        enabled,
    });

export const useAdminActivityRuns = (filters: AdminActivityFilters) =>
    useInfiniteQuery({
        queryKey: queryKeys.admin.activity({ ...filters }),
        queryFn: ({ pageParam }) => fetchAdminActivityRuns(filters, pageParam),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
        placeholderData: keepPreviousData,
    });

export const useAdminUsers = (filters: AdminUsersFilters, enabled = true) =>
    useQuery({
        queryKey: queryKeys.admin.users({ ...filters }),
        queryFn: () => fetchAdminUsers(filters),
        placeholderData: keepPreviousData,
        enabled,
    });

export const useAdminUser = (id: string | null) =>
    useQuery({
        queryKey: queryKeys.admin.user(id ?? ""),
        queryFn: () => fetchAdminUser(id!),
        enabled: id !== null,
    });

export const useAdminGameEvents = (group: GameEventGroup | undefined) =>
    useInfiniteQuery({
        queryKey: queryKeys.admin.gameEvents(group ?? "all"),
        queryFn: ({ pageParam }) => fetchAdminGameEvents(group, pageParam),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
        placeholderData: keepPreviousData,
    });

export const useAdminEmailMessages = (
    filters: { group?: EmailMessageGroup; userId?: string },
    limit = 40
) =>
    useInfiniteQuery({
        queryKey: queryKeys.admin.emailMessages({ ...filters, limit }),
        queryFn: ({ pageParam }) =>
            fetchAdminEmailMessages(filters, pageParam, limit),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
        placeholderData: keepPreviousData,
    });

export const useIgdbUsage = () =>
    useQuery({
        queryKey: queryKeys.admin.igdbUsage,
        queryFn: fetchIgdbUsage,
    });

export const useAdminGameSearch = (q: string) =>
    useQuery({
        queryKey: queryKeys.admin.gameSearch(q),
        queryFn: () => searchAdminGames(q),
        enabled: q.trim().length >= 2,
        placeholderData: keepPreviousData,
    });

/** A catalogue change shows up in the game log, the request count and the
 *  search. */
const useCatalogueInvalidator = () => {
    const queryClient = useQueryClient();
    return () =>
        queryClient.invalidateQueries({ queryKey: ["admin", "games"] });
};

export const usePullGames = () => {
    const invalidate = useCatalogueInvalidator();
    return useMutation({
        mutationFn: (input: AdminPullInput) => pullAdminGames(input),
        onSettled: invalidate,
    });
};

export const useImportGame = () => {
    const invalidate = useCatalogueInvalidator();
    return useMutation({
        mutationFn: (igdbId: number) => importAdminGame(igdbId),
        onSettled: invalidate,
    });
};

export const useResyncGame = () => {
    const invalidate = useCatalogueInvalidator();
    return useMutation({
        mutationFn: (id: number) => resyncAdminGame(id),
        onSettled: invalidate,
    });
};

export const useSetTrending = () => {
    const queryClient = useQueryClient();
    const invalidate = useCatalogueInvalidator();
    return useMutation({
        mutationFn: ({ id, isTrending }: { id: number; isTrending: boolean }) =>
            setAdminGameTrending(id, isTrending),
        onSettled: () => {
            invalidate();
            // the home page's trending rail
            queryClient.invalidateQueries({ queryKey: queryKeys.games.all });
        },
    });
};

export const useAnnouncements = () =>
    useQuery({
        queryKey: queryKeys.admin.announcements,
        queryFn: fetchAnnouncements,
    });

export const useSendAnnouncement = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: SendAnnouncementInput) => sendAnnouncement(input),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.announcements,
            });
            // the admin has an inbox too, and just got a copy
            queryClient.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            });
        },
    });
};

export const useSendTestAnnouncement = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (input: SendAnnouncementInput) =>
            sendTestAnnouncement(input),
        onSuccess: () =>
            queryClient.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            }),
    });
};

/** How many members a news email would reach, for the send confirmation. */
export const useEmailStats = () =>
    useQuery({
        queryKey: queryKeys.admin.emailStats,
        queryFn: fetchEmailStats,
    });

export const useEmailAudience = (enabled = true) =>
    useQuery({
        queryKey: queryKeys.admin.emailAudience,
        queryFn: fetchEmailAudience,
        enabled,
    });

export const useAdminPatchNotes = (enabled = true) =>
    useQuery({
        queryKey: queryKeys.admin.patchNotes,
        queryFn: fetchAdminPatchNotes,
        enabled,
    });

export const useAnnouncePatchNote = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (send: PatchNoteSend) => announcePatchNote(send),
        onSuccess: () => {
            // the history and the patch notes both
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.announcements,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.attention,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            });
        },
    });
};

export const useSendTestPatchNote = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (send: PatchNoteSend) => sendTestPatchNote(send),
        onSuccess: () =>
            queryClient.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            }),
    });
};

export const useRetractAnnouncement = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (id: number) => retractAnnouncement(id),
        onSuccess: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.announcements,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.attention,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            });
        },
    });
};

/** This year's Wrapped: when it opens, and whether it's been sent. */
export const useAdminWrapped = () =>
    useQuery({
        queryKey: queryKeys.admin.wrapped,
        queryFn: fetchAdminWrapped,
    });

/** Who publishing tells, or told. Its key sits under the state's, so
 *  publishing refreshes both. */
export const useAdminWrappedAudience = () =>
    useQuery({
        queryKey: queryKeys.admin.wrappedAudience,
        queryFn: fetchAdminWrappedAudience,
    });

/** Sends the year's Wrapped: every member's bell, then the news email. A
 *  failure reloads the state too, since the bells may have gone. */
export const usePublishWrapped = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: publishWrapped,
        onSettled: () => {
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.wrapped,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.attention,
            });
            queryClient.invalidateQueries({
                queryKey: queryKeys.notifications.all,
            });
        },
    });
};

/** The nav's counts. Each page that clears one invalidates it too. */
export const useAdminAttention = () =>
    useQuery({
        queryKey: queryKeys.admin.attention,
        queryFn: fetchAdminAttention,
        refetchInterval: 60_000,
    });

/** Gone at once, and back if it couldn't be saved. */
export const useDismissJobFailure = () => {
    const queryClient = useQueryClient();
    const key = queryKeys.admin.attention;
    return useMutation({
        mutationFn: dismissJobFailure,
        onMutate: async (id: number) => {
            await queryClient.cancelQueries({ queryKey: key });
            queryClient.setQueryData<AdminAttention>(
                key,
                (old) =>
                    old && {
                        ...old,
                        jobs: old.jobs?.filter((job) => job.id !== id),
                    }
            );
        },
        onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
    });
};

export const useAdminGlance = () =>
    useQuery({
        queryKey: queryKeys.admin.glance,
        queryFn: fetchAdminGlance,
        // Sending something changes it from another page.
        staleTime: 0,
    });

export const useAdminHealth = () =>
    useQuery({
        queryKey: queryKeys.admin.health,
        queryFn: fetchAdminHealth,
        // a status page should not show a minute-old "up"; the few seconds
        // are so two parts of one page ask once
        staleTime: 10_000,
        refetchInterval: 60_000,
    });

/** Slow to work out and slow to change, so kept for ten minutes and only
 *  asked for by the page that shows it. */
export const useDatabaseTables = () =>
    useQuery({
        queryKey: queryKeys.admin.databaseTables,
        queryFn: fetchDatabaseTables,
        staleTime: 10 * 60_000,
    });

export const useServerErrors = () =>
    useInfiniteQuery({
        queryKey: queryKeys.admin.errors,
        queryFn: ({ pageParam }) => fetchServerErrors(pageParam),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
    });

export const useClientErrors = () =>
    useInfiniteQuery({
        queryKey: queryKeys.admin.clientErrors,
        queryFn: ({ pageParam }) => fetchClientErrors(pageParam),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: (last) => last.nextBefore ?? undefined,
    });

export const useAdminReports = (status: ReportStatus, page: number) =>
    useQuery({
        queryKey: queryKeys.admin.reports(status, page),
        queryFn: () => fetchAdminReports({ status, page }),
        placeholderData: keepPreviousData,
    });

export const useResolveReport = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: ({
            id,
            input,
        }: {
            id: number;
            input: ResolveReportInput;
        }) => resolveReport(id, input),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
            queryClient.invalidateQueries({
                queryKey: queryKeys.admin.attention,
            });
        },
    });
};
