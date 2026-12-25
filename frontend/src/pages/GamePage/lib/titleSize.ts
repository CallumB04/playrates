/** A title's size beside the small cover of a phone, by how long it is:
 *  "The Legend of Zelda: Tears of the Kingdom – Nintendo Switch 2 Edition"
 *  has the same column as "Hades". */
export const titleSize = (title: string): string => {
    const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length));
    if (title.length > 48 || longestWord > 14) {
        return "max-lg:text-[19px] max-lg:leading-[1.18]";
    }
    if (title.length > 26 || longestWord > 11) {
        return "max-lg:text-[22px] max-lg:leading-[1.14]";
    }
    return "max-lg:text-[27px] max-lg:leading-[1.08]";
};
