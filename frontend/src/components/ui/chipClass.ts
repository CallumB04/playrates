import { cn } from "../../lib/cn";

/** A small plate naming a thing: a game page's platforms and genres, a
 *  filter that's on. */
export const chipClass = (selected = false, className?: string) =>
    cn(
        "inline-flex min-h-11 items-center gap-2 rounded-sm border px-3.5 text-label-sm lift sm:min-h-0 sm:py-1.5",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        selected
            ? "border-action-edge bg-action text-action-ink shadow-solid"
            : "border-subtle bg-surface-raised text-content-secondary hover:-translate-y-px hover:border-strong hover:text-content",
        className
    );
