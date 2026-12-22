import { z } from "zod";
import { PROFILE_ACCENT_SLUGS } from "./profileAccent.js";

/* What the API checks input against. Apart from profileAccent.ts, which the app's
   first page needs, so zod loads only with the pages that use it. */

export const ProfileAccentSchema = z.enum(PROFILE_ACCENT_SLUGS);
