import type { RatingCategory } from "@playrates/shared";

/** The scores so far, to the nearest half point, as the rating reads.
 *  None until one is scored. */
export const runningAverage = (
    scores: Partial<Record<RatingCategory, number>>
): number | null => {
    const given = Object.values(scores).filter(
        (n): n is number => typeof n === "number"
    );
    if (given.length === 0) return null;
    const mean = given.reduce((a, b) => a + b, 0) / given.length;
    return Math.round(mean * 2) / 2;
};

/**
 * The rating to save beside the scores: their average, unless there's a
 * different rating already and its owner chose to keep it. Undefined leaves
 * the rating as it is.
 */
export const ratingAfter = (
    average: number,
    current: number | null,
    useAverage: boolean
): number | undefined =>
    current !== null && current !== average && !useAverage
        ? undefined
        : average;
