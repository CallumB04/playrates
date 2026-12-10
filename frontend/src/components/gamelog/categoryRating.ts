/** What saving category scores does to a rating already there. */
export type RatingChoice = "average" | "keep";

/**
 * The rating to save beside the scores: their average, unless there's a
 * different rating already and its owner chose to keep it. Undefined leaves
 * the rating as it is.
 */
export const ratingAfter = (
    average: number,
    current: number | null,
    choice: RatingChoice
): number | undefined =>
    current !== null && current !== average && choice === "keep"
        ? undefined
        : average;
