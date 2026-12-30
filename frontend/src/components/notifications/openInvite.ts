import { createContext } from "react";

/** Opens the invite over the page. The bell's to give, as what it opens has
 *  to outlive the bell closing. */
export const OpenInvite = createContext<() => void>(() => {});
