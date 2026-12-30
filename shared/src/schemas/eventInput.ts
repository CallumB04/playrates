import { z } from "zod";
import {
  EVENT_KINDS,
  EVENT_LOGOS,
  REVEAL_TAGS,
  type EventLogoKey,
} from "./event.js";
import { AdminGiveawayInputSchema } from "./giveaway.js";

/* What the API checks events' input against. Apart from event.ts, which the
   app's first page needs, so these load with the pages that use them. */

export const EventSlugParamSchema = z.object({
  slug: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
});

export const AwardCategoryParamSchema = EventSlugParamSchema.extend({
  categoryId: z.coerce.number().int().positive(),
});

export const AwardPickInputSchema = z
  .object({ nomineeId: z.number().int().positive() })
  .strict();

export type AwardPickInput = z.infer<typeof AwardPickInputSchema>;

export const RevealParamSchema = EventSlugParamSchema.extend({
  revealId: z.coerce.number().int().positive(),
});

/* ----------------------------------------------------------------- admin */

const SlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes");

const LOGO_KEYS = Object.keys(EVENT_LOGOS) as [EventLogoKey, ...EventLogoKey[]];

export const AdminEventInputSchema = z
  .object({
    kind: z.enum(EVENT_KINDS),
    slug: SlugSchema,
    name: z.string().trim().min(1).max(120),
    // Optional so an admin tab from before it was dropped still saves.
    tagline: z.string().trim().max(160).default(""),
    about: z.string().trim().max(2000).default(""),
    organiser: z.string().trim().max(120).default(""),
    organiserUrl: z.url().max(300).nullable().default(null),
    watchUrl: z.url().max(300).nullable().default(null),
    logo: z.enum(LOGO_KEYS).nullable().default(null),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }).nullable().default(null),
    /** An awards night's own part; required for one, refused otherwise. */
    awards: z
      .object({ picksCloseAt: z.iso.datetime({ offset: true }) })
      .strict()
      .nullable()
      .default(null),
    /** A giveaway's own part, as an awards night's is. */
    giveaway: AdminGiveawayInputSchema.nullable().default(null),
  })
  .strict()
  .refine((e) => (e.kind === "awards") === (e.awards !== null), {
    message: "An awards night needs its picks to close",
    path: ["awards"],
  })
  .refine(
    (e) =>
      e.kind === "giveaway"
        ? e.giveaway !== null && e.endsAt !== null
        : e.giveaway === null,
    {
      message: "A giveaway needs its prizes and an end",
      path: ["giveaway"],
    },
  )
  .refine((e) => !e.endsAt || Date.parse(e.endsAt) > Date.parse(e.startsAt), {
    message: "It has to end after it starts",
    path: ["endsAt"],
  });

export type AdminEventInput = z.infer<typeof AdminEventInputSchema>;

export const AdminEventPublishSchema = z
  .object({ published: z.boolean() })
  .strict();

export const AdminCategoryInputSchema = z
  .object({
    slug: SlugSchema,
    name: z.string().trim().min(1).max(120),
    blurb: z.string().trim().max(300).default(""),
    section: z.string().trim().max(60).default(""),
    headline: z.boolean().default(false),
  })
  .strict();

export type AdminCategoryInput = z.infer<typeof AdminCategoryInputSchema>;

/** A game, a name, or a name with the game they're there for. */
export const AdminNomineeInputSchema = z
  .object({
    gameId: z.number().int().positive().nullable().default(null),
    label: z.string().trim().min(1).max(120).nullable().default(null),
    detail: z.string().trim().min(1).max(120).nullable().default(null),
  })
  .strict()
  .refine((n) => n.gameId !== null || n.label !== null, {
    message: "Choose a game or write a name",
    path: ["gameId"],
  });

export type AdminNomineeInput = z.infer<typeof AdminNomineeInputSchema>;

export const AdminWinnerSchema = z.object({ won: z.boolean() }).strict();

/** Ids in the order they should show. */
export const AdminReorderSchema = z
  .object({ ids: z.array(z.number().int().positive()).min(1).max(200) })
  .strict();

export const AdminEventIdParamSchema = z.object({
  eventId: z.coerce.number().int().positive(),
});

export const AdminCategoryIdParamSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
});

export const AdminNomineeIdParamSchema = z.object({
  nomineeId: z.coerce.number().int().positive(),
});

/** A game shown at a showcase, or a name for one without a page yet. */
export const AdminRevealInputSchema = z
  .object({
    gameId: z.number().int().positive().nullable().default(null),
    label: z.string().trim().min(1).max(120).nullable().default(null),
    tag: z.enum(REVEAL_TAGS),
  })
  .strict()
  .refine((r) => r.gameId !== null || r.label !== null, {
    message: "Choose a game or write a name",
    path: ["gameId"],
  });

export type AdminRevealInput = z.infer<typeof AdminRevealInputSchema>;

export const AdminRevealIdParamSchema = z.object({
  revealId: z.coerce.number().int().positive(),
});
