import { cn } from "../../lib/cn";

/** One tab in a TabRow, for a link or a button to wear. */
export const tabRowItemClass = (active: boolean) =>
    cn(
        "group relative flex min-h-12 shrink-0 items-center gap-2 px-3 text-body-sm whitespace-nowrap transition-colors sm:px-4 lg:min-h-11",
        // The bar, over the rule: the chosen one in brand, a hint on hover.
        "after:absolute after:inset-x-3 after:bottom-0 after:z-10 after:h-0.5 after:rounded-full after:transition-colors sm:after:inset-x-4",
        "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand",
        active
            ? "font-medium text-content after:bg-brand"
            : "text-content-secondary after:bg-transparent hover:text-content hover:after:bg-strong"
    );
