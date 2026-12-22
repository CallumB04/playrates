import { z } from "zod";
import { REACTION_KEYS, DEFAULT_REACTION } from "./reactions.js";

/* What the API checks input against. Apart from reactions.ts, which the app's
   first page needs, so zod loads only with the pages that use it. */

/** Leaving a reaction: the same one again takes it back. */
export const ReactBodySchema = z
  .object({ reaction: z.enum(REACTION_KEYS).default(DEFAULT_REACTION) })
  .strict()
  // An empty POST, as the vote button sent, is an upvote.
  .default({ reaction: DEFAULT_REACTION });
