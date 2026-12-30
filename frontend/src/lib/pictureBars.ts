import { useEffect, useState } from "react";
import { igdbSized, isIgdbImage } from "@playrates/shared";

/** How much of a picture is black bar at each end, as shares of it. */
export interface Bars {
    /** At the top, and as much again at the foot. */
    y: number;
    /** At the left, and as much again at the right. */
    x: number;
}

const NONE: Bars = { x: 0, y: 0 };

/** As bright as a bar gets, 0 to 255: JPEG leaves a little noise in it. */
const BLACK = 24;
/** Thinner than this isn't seen; thicker is a logo on black. */
const THINNEST = 0.015;
const THICKEST = 0.22;
/** How far the two ends of one pair can differ. */
const UNEVEN = 0.02;

/** A pair's thickness, from how lit each line across the picture is. */
const pair = (lit: number[]): number => {
    const last = lit.length - 1;
    const start = lit.findIndex((share) => share > 0);
    if (start < 0) return 0;
    const end = [...lit].reverse().findIndex((share) => share > 0);
    // A bar gives way to picture right across it. A dark scene doesn't, nor
    // does a logo, which zooming in would cut.
    const inside = (at: number, step: number) =>
        Math.max(lit[at] ?? 0, lit[at + step] ?? 0, lit[at + 2 * step] ?? 0);
    if (inside(start, 1) < 0.5 || inside(last - end, -1) < 0.5) return 0;
    const thin = Math.min(start, end) / lit.length;
    const thick = Math.max(start, end) / lit.length;
    return thin >= THINNEST && thick <= THICKEST && thick - thin <= UNEVEN
        ? thick
        : 0;
};

/** The bars in a picture's RGBA pixels. */
export const barsIn = (
    pixels: ArrayLike<number>,
    width: number,
    height: number
): Bars => {
    const isLit = (x: number, y: number) => {
        const at = (y * width + x) * 4;
        return Math.max(pixels[at], pixels[at + 1], pixels[at + 2]) > BLACK;
    };
    const share = (count: number, test: (i: number) => boolean) => {
        let lit = 0;
        for (let i = 0; i < count; i++) if (test(i)) lit += 1;
        return lit / count;
    };
    const y = pair(
        Array.from({ length: height }, (_, row) =>
            share(width, (x) => isLit(x, row))
        )
    );
    // Between the bars above and below, which are dark in every column.
    const from = Math.ceil(y * height);
    const x = pair(
        Array.from({ length: width }, (_, column) =>
            share(height - 2 * from, (row) => isLit(column, row + from))
        )
    );
    return { x, y };
};

const read = (url: string) =>
    new Promise<Bars>((done) => {
        const img = new Image();
        // To be let read its pixels. In a size nothing else shows, as a copy
        // cached without this is refused.
        img.crossOrigin = "anonymous";
        img.onerror = () => done(NONE);
        img.onload = () => {
            try {
                const { naturalWidth: width, naturalHeight: height } = img;
                const canvas = document.createElement("canvas");
                canvas.width = width;
                canvas.height = height;
                const ink = canvas.getContext("2d");
                ink?.drawImage(img, 0, 0);
                const data = ink?.getImageData(0, 0, width, height).data;
                done(data ? barsIn(data, width, height) : NONE);
            } catch {
                done(NONE);
            }
        };
        img.src = igdbSized(url, "logo_med");
    });

const known = new Map<string, Bars>();

/** The style that puts a picture's bars outside its frame, for one that
 *  fills it with `object-cover`. `position` is how far down the picture the
 *  frame looks, as a percentage. */
export const pastBars = ({ x, y }: Bars, position: number) =>
    x || y
        ? {
              // A hair more, for the soft line where a bar ends.
              scale: `${(1.01 / (1 - 2 * Math.max(x, y))).toFixed(3)}`,
              // Nearer an end than its bar is thick, the bar would show.
              objectPosition: `50% ${Math.min(Math.max(position, y * 100), 100 - y * 100)}%`,
          }
        : undefined;

/** Some of IGDB's pictures have a film's black bars in them, which end in a
 *  flat line across a page. None until the picture has been read. */
export const useBars = (url: string | null | undefined): Bars => {
    const [, tell] = useState(0);
    useEffect(() => {
        if (!url || !isIgdbImage(url) || known.has(url)) return;
        let here = true;
        void read(url).then((bars) => {
            known.set(url, bars);
            if (here && (bars.x || bars.y)) tell((n) => n + 1);
        });
        return () => {
            here = false;
        };
    }, [url]);
    return (url && known.get(url)) || NONE;
};
