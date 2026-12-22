import { ApiError } from "../api";

/** What to tell a member when something fails: the API's own words when it
 *  turned the request down for a reason, and the caller's when it broke, as
 *  "Request failed with status code 502" means nothing to them. */
export const memberMessage = (error: unknown, fallback: string): string => {
    if (!(error instanceof ApiError)) return fallback;
    // Refused here for being offline, in words written for them.
    if (error.code === "offline") return error.message;
    const refused = error.status !== undefined && error.status < 500;
    // A refusal from outside the API (a proxy) comes without its words.
    const unexplained = error.message.startsWith("Request failed with status");
    return refused && !unexplained ? error.message : fallback;
};
