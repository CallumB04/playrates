/** Room for a title in a line that says something about it. */
const LONGEST = 42;

/** A game's title for the middle of a sentence. A long one loses its last
 *  words, so the sentence round it is never what gets cut. Not its subtitle:
 *  "Star Wars" could be any of them. */
export const shortTitle = (title: string): string => {
    if (title.length <= LONGEST) return title;
    const cut = title.slice(0, LONGEST);
    const end = cut.lastIndexOf(" ");
    return `${cut.slice(0, end > 12 ? end : LONGEST).replace(/[\s:–-]+$/, "")}…`;
};
