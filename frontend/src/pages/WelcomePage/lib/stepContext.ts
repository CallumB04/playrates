import { createContext } from "react";

/** The heading each step is read out by, and gives focus to. */
export const TITLE_ID = "welcome-title";

/** Whether this step was gone back to, so it comes in from the left. */
export const DirectionContext = createContext(false);
