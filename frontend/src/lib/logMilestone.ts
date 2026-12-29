/** What saving someone's first game says, in place of "Entry saved". Null for
 *  every other: round numbers are a badge's to mark. */
export const logMilestone = (count: number): string | null =>
    count === 1 ? "Your first game is on your shelves" : null;
