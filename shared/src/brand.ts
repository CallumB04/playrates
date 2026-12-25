/**
 * The logo's own drawing, for everywhere that can't load it as a picture:
 * the site's header, the pictures the API draws, the emails' lockup and
 * the brand assets script. One copy, so they can't drift.
 *
 * The mark is a P that is also a progress ring: 196 across, a line 50
 * wide, three quarters of the way round, with a dot 50 wide in the middle.
 */
export const LOGO_MARK = {
  width: 196,
  height: 238,
  ring: "M0 238V98A98 98 0 1 1 98 196V146A48 48 0 1 0 50 98V238Z",
  dot: { x: 98, y: 98, r: 25 },
} as const;

/** The name with the mark as its P. `letters` is "layRates" in Readex Pro
 *  Bold, outlined and placed beside the mark in the mark's own units. */
export const LOGO_WORDMARK = {
  viewBox: "0 -9 1523 318",
  width: 1523,
  height: 318,
  letters:
    "M231 233.4v-241.9h52.6v241.9h-52.6ZM366.3 236.7q-16.3 0-29.6-6.5-13.2-6.6-20.9-18.2-7.7-11.6-7.7-27.3 0-53.9 77.5-53.9h25.8v-4q0-13.4-7.3-19.7-7.4-6.4-20.5-6.4-12.7 0-22.7 4.7-9.9 4.8-19.1 15.6l-31.4-30.4q15.7-16.1 36-25.2 20.2-9.2 44.1-9.2 32.7 0 52.2 14.9 19.4 14.9 19.4 45.6v116.7h-50.7v-15.3q-9.4 8.5-21 13.5-11.7 5.1-24.1 5.1ZM378.7 198.1q19.7 0 32.7-13.4v-20.9h-24.5q-13.4 0-20.7 4.7-7.4 4.8-7.4 13.6 0 7.2 5.6 11.6 5.5 4.4 14.3 4.4ZM514.1 308.6l33.7-79.4-77.5-169.4h59.5l36.6 87.6q3.9 8.5 6.9 19 1.3-3.3 2.4-6.9 1.2-3.6 2.5-7.5l32-92.2h59.8l-73.5 173.6-29.8 75.2h-52.6ZM691.9 233.4v-228.8h103.7q22.2 0 39.9 9.5 17.6 9.4 27.9 25.9 10.3 16.6 10.3 37.8 0 22.9-11.4 40.5-11.5 17.7-30.4 26.9l51 88.6-63.8-.4-45.1-80.1h-28.8v80.1h-53.3ZM745.2 109.8h45.5q12.7 0 20.4-8.1 7.7-8.2 7.7-20.9 0-13.5-8.8-21.5-8.9-8-24.2-8h-40.6v58.5ZM949.6 236.7q-16.4 0-29.6-6.5-13.3-6.6-21-18.2-7.6-11.6-7.6-27.3 0-53.9 77.4-53.9h25.9v-4q0-13.4-7.4-19.7-7.3-6.4-20.4-6.4-12.8 0-22.7 4.7-10 4.8-19.2 15.6l-31.4-30.4q15.7-16.1 36-25.2 20.3-9.2 44.1-9.2 32.7 0 52.2 14.9 19.4 14.9 19.4 45.6v116.7h-50.6v-15.3q-9.5 8.5-21.1 13.5-11.6 5.1-24 5.1ZM962 198.1q19.6 0 32.7-13.4v-20.9h-24.6q-13.4 0-20.7 4.7-7.4 4.8-7.4 13.6 0 7.2 5.6 11.6 5.5 4.4 14.4 4.4ZM1093.4 233.4v-127.5h-30.7v-46.1h30.7v-43.8h52.6v43.8h33.4v46.1h-33.4v127.5h-52.6ZM1282.4 236.7q-28.8 0-50.2-11.4-21.4-11.5-33-31.6-11.6-20.1-11.6-45.9 0-27.2 11.4-47.8 11.4-20.6 31.5-32.2 20.1-11.6 45.6-11.6 24.2 0 42.9 11.3 18.6 11.3 29.2 31.1 10.7 19.7 10 45.2l-.3 14.4h-119q4.2 15.1 16.8 23.9 12.6 8.8 32.5 8.8 10.8 0 19.7-3.2 8.8-3.3 18.9-11.2l24.5 34.7q-15.3 13.1-33.1 19.3-17.9 6.2-35.8 6.2ZM1277.1 100.4q-31.7 0-38.5 28.1h70.9v-.7q-1-12.1-10-19.8-9-7.6-22.4-7.6ZM1441.9 236.7q-24.8 0-44.5-8-19.6-8-31.3-22.1l32-27.4q10.1 10.1 22.9 14.8 12.7 4.8 24.2 4.8 8.5 0 13.4-3.8 4.9-3.7 4.9-10 0-6.5-5.6-9.8-2.6-1.6-9.5-4.1-6.8-2.4-17.6-5-31.4-7.9-45.1-22.3-13.4-13.4-13.4-34 0-16 9.6-28.1 9.7-12.1 25.3-18.8 15.7-6.7 34-6.7 21.3 0 39.9 7.1 18.7 7 31.7 19.4l-27.7 31.1q-8.5-8.2-20.6-14.1-12.1-5.9-21.6-5.9-20 0-20 13.1 0 6.9 6.9 11.4 2.9 1.7 10.3 4.3 7.4 2.6 19.5 5.9 30.7 8.2 43.8 22.2 10.4 10.8 10.4 28.8 0 16.7-9.3 29.6-9.3 12.9-25.5 20.2-16.2 7.4-37.1 7.4Z",
} as const;

/** The logo's colours by what it stands on. `ring` is for the mark by itself;
 *  in the name it takes the letters' colour, or small it reads as "layRates".
 *  The dot is a deeper gold on paper, where the bright one fades away. */
export const LOGO_COLOURS = {
  light: { letters: "#0f0e12", ring: "#6a44f0", dot: "#f7ab00" },
  dark: { letters: "#f9f8fc", ring: "#7c5cff", dot: "#ffc933" },
  purple: { letters: "#ffffff", ring: "#ffffff", dot: "#ffc933" },
} as const;
export type LogoGround = keyof typeof LOGO_COLOURS;

/** The logo as an SVG document, for whatever draws from a data URI. */
export const logoSvg = (
  part: "mark" | "wordmark",
  ground: LogoGround,
): string => {
  const c = LOGO_COLOURS[ground];
  const { ring, dot } = LOGO_MARK;
  const box =
    part === "mark"
      ? `0 0 ${LOGO_MARK.width} ${LOGO_MARK.height}`
      : LOGO_WORDMARK.viewBox;
  const letters =
    part === "mark"
      ? ""
      : `<path fill="${c.letters}" d="${LOGO_WORDMARK.letters}"/>`;
  const { width, height } = part === "mark" ? LOGO_MARK : LOGO_WORDMARK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${width}" height="${height}"><path fill="${part === "mark" ? c.ring : c.letters}" d="${ring}"/><circle cx="${dot.x}" cy="${dot.y}" r="${dot.r}" fill="${c.dot}"/>${letters}</svg>`;
};
