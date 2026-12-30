import { createContext, type RefObject } from "react";

/** For an import that fills a screen rather than a popup: where its buttons
 *  go, and what the screen's own Back does before it closes it. */
export interface ImportFrame {
    foot: HTMLElement | null;
    back: RefObject<(() => void) | null>;
}

export const ImportFrameContext = createContext<ImportFrame | null>(null);
