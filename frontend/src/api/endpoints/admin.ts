import type {
    ActivityGroup,
    ActivityKind,
    ActivityPeriod,
    AdminActivityCounts,
    AdminActivityEvent,
    AdminActivityRun,
    AdminAttention,
    AdminWrapped,
    AdminWrappedAudience,
    AdminStaying,
    AdminGameEvent,
    AdminEmailMessage,
    EmailMessageGroup,
    AdminGameSummary,
    AdminDatabaseTable,
    AdminGlance,
    AdminHealth,
    AdminImportResult,
    AdminMetric,
    AdminMetricDetail,
    AdminOverview,
    AdminPatchNote,
    AdminPullInput,
    AdminPullResult,
    AdminRange,
    AdminUserDetail,
    AdminUserSummary,
    AdminUsersQuery,
    Announcement,
    ClientErrorEntry,
    CursorPage,
    EmailAudience,
    EmailStats,
    GameEventGroup,
    Paginated,
    IgdbUsage,
    ServerErrorEntry,
    AdminProgress,
    SendAnnouncementInput,
} from "@playrates/shared";
import { api } from "../client";
import { displayTimeZone } from "../../lib/format";
import { compactParams } from "./games";

export const fetchAdminStaying = async (
    range: AdminRange
): Promise<AdminStaying> =>
    (
        await api.get<AdminStaying>("/admin/stats/staying", {
            params: { range },
        })
    ).data;

export const fetchAdminProgress = async (): Promise<AdminProgress> =>
    (await api.get<AdminProgress>("/admin/progress")).data;

export const fetchAdminOverview = async (
    range: AdminRange
): Promise<AdminOverview> =>
    (
        await api.get<AdminOverview>("/admin/stats/overview", {
            params: { range },
        })
    ).data;

export const fetchAdminMetric = async (
    metric: AdminMetric,
    range: AdminRange
): Promise<AdminMetricDetail> =>
    (
        await api.get<AdminMetricDetail>(`/admin/stats/${metric}`, {
            params: { range },
        })
    ).data;

/** Who, which game and how far back: what the counts are counted over. */
export interface AdminActivityScope {
    userId?: string;
    gameId?: number;
    period?: ActivityPeriod;
}

export interface AdminActivityFilters extends AdminActivityScope {
    group?: ActivityGroup;
    kind?: ActivityKind;
}

export const fetchAdminActivityCounts = async (
    scope: AdminActivityScope
): Promise<AdminActivityCounts> =>
    (
        await api.get<AdminActivityCounts>("/admin/activity/counts", {
            params: compactParams({ ...scope }),
        })
    ).data;

/** How many people did each kind, over the same scope. */
export const fetchAdminActivityRuns = async (
    filters: AdminActivityFilters,
    before?: number,
    limit = 40
): Promise<CursorPage<AdminActivityRun>> =>
    (
        await api.get<CursorPage<AdminActivityRun>>("/admin/activity/runs", {
            params: compactParams({
                ...filters,
                zone: displayTimeZone(),
                before,
                limit,
            }),
        })
    ).data;

/** Everything in the run whose newest event this is. */
export const fetchAdminActivityRun = async (
    latestId: number,
    { gameId, period }: AdminActivityScope,
    before?: number
): Promise<CursorPage<AdminActivityEvent>> =>
    (
        await api.get<CursorPage<AdminActivityEvent>>(
            `/admin/activity/runs/${latestId}`,
            {
                params: compactParams({
                    gameId,
                    period,
                    zone: displayTimeZone(),
                    before,
                    limit: 40,
                }),
            }
        )
    ).data;

export interface AdminUsersFilters {
    q?: string;
    sort?: AdminUsersQuery["sort"];
    page?: number;
}

export const fetchAdminUsers = async (
    filters: AdminUsersFilters
): Promise<Paginated<AdminUserSummary>> =>
    (
        await api.get<Paginated<AdminUserSummary>>("/admin/users", {
            params: compactParams({ ...filters, limit: 25 }),
        })
    ).data;

export const fetchAdminUser = async (id: string): Promise<AdminUserDetail> =>
    (await api.get<AdminUserDetail>(`/admin/users/${id}`)).data;

export const fetchAdminGameEvents = async (
    group: GameEventGroup | undefined,
    before?: number
): Promise<CursorPage<AdminGameEvent>> =>
    (
        await api.get<CursorPage<AdminGameEvent>>("/admin/games/events", {
            params: compactParams({ group, before, limit: 40 }),
        })
    ).data;

export const fetchAdminEmailMessages = async (
    filters: { group?: EmailMessageGroup; userId?: string },
    before?: number,
    limit = 40
): Promise<CursorPage<AdminEmailMessage>> =>
    (
        await api.get<CursorPage<AdminEmailMessage>>("/admin/email/messages", {
            params: compactParams({ ...filters, before, limit }),
        })
    ).data;

export const fetchIgdbUsage = async (): Promise<IgdbUsage> =>
    (await api.get<IgdbUsage>("/admin/games/igdb-usage")).data;

export const searchAdminGames = async (
    q: string
): Promise<AdminGameSummary[]> =>
    (
        await api.get<AdminGameSummary[]>("/admin/games/search", {
            params: { q },
        })
    ).data;

export const pullAdminGames = async (
    input: AdminPullInput
): Promise<AdminPullResult> =>
    (await api.post<AdminPullResult>("/admin/games/pull", input)).data;

export const importAdminGame = async (
    igdbId: number
): Promise<AdminImportResult> =>
    (await api.post<AdminImportResult>("/admin/games/import", { igdbId })).data;

export const resyncAdminGame = async (id: number): Promise<AdminGameSummary> =>
    (await api.post<AdminGameSummary>(`/admin/games/${id}/resync`)).data;

export const setAdminGameTrending = async (
    id: number,
    isTrending: boolean
): Promise<AdminGameSummary> =>
    (await api.patch<AdminGameSummary>(`/admin/games/${id}`, { isTrending }))
        .data;

export const fetchAnnouncements = async (): Promise<Announcement[]> =>
    (await api.get<Announcement[]>("/admin/announcements")).data;

export const sendAnnouncement = async (
    input: SendAnnouncementInput
): Promise<Announcement> =>
    (await api.post<Announcement>("/admin/announcements", input)).data;

export const sendTestAnnouncement = async (
    input: SendAnnouncementInput
): Promise<void> => {
    await api.post("/admin/announcements/test", input);
};

export const fetchEmailAudience = async (): Promise<EmailAudience> =>
    (await api.get<EmailAudience>("/admin/email/audience")).data;

export const fetchEmailStats = async (): Promise<EmailStats> =>
    (await api.get<EmailStats>("/admin/email/stats")).data;

export const fetchAdminPatchNotes = async (): Promise<AdminPatchNote[]> =>
    (await api.get<AdminPatchNote[]>("/admin/patch-notes")).data;

export interface PatchNoteSend {
    messageId: number;
    email: boolean;
}

export const announcePatchNote = async ({
    messageId,
    email,
}: PatchNoteSend): Promise<AdminPatchNote> =>
    (
        await api.post<AdminPatchNote>(
            `/admin/patch-notes/${messageId}/announce`,
            { email }
        )
    ).data;

export const sendTestPatchNote = async ({
    messageId,
    email,
}: PatchNoteSend): Promise<void> => {
    await api.post(`/admin/patch-notes/${messageId}/test`, { email });
};

export const retractAnnouncement = async (id: number): Promise<Announcement> =>
    (await api.post<Announcement>(`/admin/announcements/${id}/retract`)).data;

export const fetchAdminWrapped = async (): Promise<AdminWrapped> =>
    (await api.get<AdminWrapped>("/admin/wrapped")).data;

export const fetchAdminWrappedAudience =
    async (): Promise<AdminWrappedAudience> =>
        (await api.get<AdminWrappedAudience>("/admin/wrapped/audience")).data;

export const publishWrapped = async (): Promise<AdminWrapped> =>
    (await api.post<AdminWrapped>("/admin/wrapped/publish")).data;

export const fetchAdminAttention = async (): Promise<AdminAttention> =>
    (await api.get<AdminAttention>("/admin/attention")).data;

export const dismissJobFailure = async (id: number): Promise<void> => {
    await api.post(`/admin/job-failures/${id}/dismiss`);
};

export const fetchAdminGlance = async (): Promise<AdminGlance> =>
    (await api.get<AdminGlance>("/admin/glance")).data;

export const fetchAdminHealth = async (): Promise<AdminHealth> =>
    (await api.get<AdminHealth>("/admin/health")).data;

export const fetchDatabaseTables = async (): Promise<AdminDatabaseTable[]> =>
    (await api.get<{ data: AdminDatabaseTable[] }>("/admin/health/tables")).data
        .data;

export const fetchClientErrors = async (
    before?: number
): Promise<CursorPage<ClientErrorEntry>> =>
    (
        await api.get<CursorPage<ClientErrorEntry>>("/admin/client-errors", {
            params: compactParams({ before, limit: 30 }),
        })
    ).data;

export const fetchServerErrors = async (
    before?: number
): Promise<CursorPage<ServerErrorEntry>> =>
    (
        await api.get<CursorPage<ServerErrorEntry>>("/admin/errors", {
            params: compactParams({ before, limit: 30 }),
        })
    ).data;
