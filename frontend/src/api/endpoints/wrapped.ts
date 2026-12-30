import {
    wrappedVersion,
    type Wrapped,
    type WrappedLayout,
} from "@playrates/shared";
import { env } from "../../lib/env";
import { api } from "../client";

/** Someone's year in games, as far as the caller may see it. */
export const fetchWrapped = async (
    username: string,
    year: number
): Promise<Wrapped> => {
    const { data } = await api.get<Wrapped>(
        `/users/${encodeURIComponent(username)}/wrapped/${year}`
    );
    return data;
};

/** Whether others may see your year. */
export const setWrappedSharing = async (
    year: number,
    shared: boolean
): Promise<void> => {
    await api.put(`/me/wrapped/${year}/sharing`, { shared });
};

/** The same picture, asked for as the member signed in: one not shared is
 *  its owner's alone, one not published yet an admin's, and an <img> can't
 *  say who's asking. */
export const fetchWrappedPicture = async (
    wrapped: Pick<Wrapped, "username" | "year">,
    signal?: AbortSignal
): Promise<Blob> => {
    const { data } = await api.get<Blob>(
        `/wrapped/${encodeURIComponent(wrapped.username)}/${wrapped.year}/image.png`,
        { params: { layout: "story" }, responseType: "blob", signal }
    );
    return data;
};

/** The year drawn as a picture, for public profiles only. The version makes
 *  each state of it its own URL, so a cached one is never stale. */
export const wrappedImageUrl = (
    wrapped: Wrapped,
    layout: WrappedLayout = "story"
): string => {
    const params = new URLSearchParams({ layout, v: wrappedVersion(wrapped) });
    return `${env.apiBaseUrl}/api/v1/wrapped/${encodeURIComponent(wrapped.username)}/${wrapped.year}/image.png?${params}`;
};
