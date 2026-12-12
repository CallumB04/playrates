import type { PlatformSystem } from "@playrates/shared";

/** The machines to choose between within the chosen family. None where the
 *  family is one machine (Switch, Linux), whose choice would say nothing the
 *  family doesn't. */
export const consolesIn = (
    systems: PlatformSystem[],
    platform: string
): PlatformSystem[] => {
    if (!platform) return [];
    const within = systems.filter((s) => s.platformSlug === platform);
    return within.length > 1 ? within : [];
};
