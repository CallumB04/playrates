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

/** The same picture, asked for as the member signed in: until a year is
 *  published only an admin may have it, and an <img> can't say who's asking. */
export const fetchWrappedPicture = async (
    wrapped: Wrapped,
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
