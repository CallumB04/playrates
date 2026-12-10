import type { RatingCategory } from "@playrates/shared";

/** What each category of an advanced rating is called, in the order it's
 *  asked and shown. */
export const RATING_CATEGORY_LABEL: Record<RatingCategory, string> = {
    gameplay: "Gameplay",
    story: "Story",
    art: "Art style",
    soundtrack: "Soundtrack",
    characters: "Characters",
};
