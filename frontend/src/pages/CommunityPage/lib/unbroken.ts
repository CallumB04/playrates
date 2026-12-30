/** So a title set large never breaks inside "co-op". */
export const unbroken = (title: string): string =>
    title.replace(/(\p{L})-(\p{L})/gu, "$1\u2011$2");
