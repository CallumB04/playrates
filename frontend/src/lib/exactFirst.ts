const plain = (text: string) =>
    text
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .toLowerCase();

/**
 * Search results with any whose title is exactly what was typed moved to
 * the front, ignoring case, accents and punctuation: typing "Hades" and
 * pressing Enter must give Hades, not Hades II because it sold more.
 */
export const exactFirst = <T extends { title: string }>(
    results: readonly T[],
    term: string
): T[] => {
    const wanted = plain(term);
    if (!wanted) return [...results];
    const exact = results.filter((r) => plain(r.title) === wanted);
    return [...exact, ...results.filter((r) => !exact.includes(r))];
};
