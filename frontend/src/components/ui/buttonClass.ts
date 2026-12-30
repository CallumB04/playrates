import { cn } from "../../lib/cn";

const BASE =
    "lift inline-flex items-center justify-center gap-2 rounded-sm border text-center " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand " +
    "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed hover:cursor-pointer " +
    "disabled:hover:translate-y-0 aria-disabled:hover:translate-y-0 " +
    // Gives a little under the finger, as a real button would.
    "active:scale-[0.97] disabled:active:scale-100 aria-disabled:active:scale-100";

const SIZES = {
    sm: "min-h-9 px-3 text-label",
    /** 44px on a phone, tightening to 40 where there's a pointer. */
    md: "min-h-11 px-4 text-body-sm sm:min-h-10",
    lg: "min-h-12 px-6 text-base",
    /** The mobile sheet's 48px floor. */
    touch: "min-h-12 px-5 text-sm",
    /** A square for an icon alone, 48px on a phone and 44 with a pointer. */
    icon: "size-12 shrink-0 p-0 sm:size-11",
} as const;

/*
 * Shapes, by what a thing is. Anything pressed to do something is a rounded
 * rectangle, as here, icon-only buttons included. A pill is a toggle or a
 * label carrying a count or a choice: a vote, a filter, a pinned list. A
 * circle is only for things that are round: avatars, badges, coins, ticks.
 */

/**
 * Six variants across rest, hover, pressed and disabled. The gesture is a
 * lift: hover rises and gathers light, press settles back down.
 */
const VARIANTS = {
    primary:
        "font-semibold text-action-ink bg-action border-action-edge shadow-solid " +
        "hover:-translate-y-px hover:bg-action-hover hover:shadow-glow " +
        "active:translate-y-0 active:bg-action-active active:shadow-none " +
        "disabled:bg-surface-sunken disabled:text-content-muted disabled:border-subtle disabled:shadow-none " +
        "aria-disabled:bg-surface-sunken aria-disabled:text-content-muted aria-disabled:border-subtle aria-disabled:shadow-none",

    secondary:
        "font-medium text-content bg-surface-raised border-subtle shadow-lip " +
        "hover:-translate-y-px hover:bg-surface-hover hover:shadow-plate " +
        "active:translate-y-0 active:shadow-none " +
        "disabled:bg-surface-sunken disabled:text-content-muted disabled:shadow-none " +
        "aria-disabled:bg-surface-sunken aria-disabled:text-content-muted aria-disabled:shadow-none",

    outline:
        "font-medium text-content bg-transparent border-strong " +
        "hover:-translate-y-px hover:border-brand hover:bg-surface-hover " +
        "active:translate-y-0 active:bg-surface-active " +
        "disabled:text-content-muted disabled:border-subtle " +
        "aria-disabled:text-content-muted aria-disabled:border-subtle",

    ghost:
        "font-medium text-content-secondary bg-transparent border-transparent " +
        "hover:bg-surface-hover hover:text-content " +
        "active:bg-surface-active " +
        "disabled:text-content-muted aria-disabled:text-content-muted",

    danger:
        "font-semibold text-destructive-ink bg-destructive border-destructive shadow-solid " +
        "hover:-translate-y-px hover:bg-destructive-hover hover:border-destructive-hover hover:shadow-lifted " +
        "active:translate-y-0 active:bg-destructive-active active:border-destructive-active active:shadow-none " +
        "disabled:bg-surface-sunken disabled:text-content-muted disabled:border-subtle disabled:shadow-none " +
        "aria-disabled:bg-surface-sunken aria-disabled:text-content-muted aria-disabled:border-subtle aria-disabled:shadow-none",

    /** For taking in something just earned: the day's chest, a new level, the
     *  end of the welcome. Never to spend, save or go somewhere, or it stops
     *  meaning that; one to a screen. */
    gold:
        "font-semibold text-accent-ink bg-accent-fill border-accent-fill-active shadow-solid " +
        "hover:-translate-y-px hover:bg-accent-fill-hover hover:shadow-lifted " +
        "active:translate-y-0 active:bg-accent-fill-active active:shadow-none " +
        "disabled:bg-surface-sunken disabled:text-content-muted disabled:border-subtle disabled:shadow-none " +
        "aria-disabled:bg-surface-sunken aria-disabled:text-content-muted aria-disabled:border-subtle aria-disabled:shadow-none",

    /** Shape and lift only, for controls that colour themselves from state. */
    bare: "border font-medium",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

export const BUTTON_VARIANTS = Object.keys(VARIANTS) as ButtonVariant[];
export const BUTTON_SIZES = Object.keys(SIZES) as ButtonSize[];

/** For elements that need the button look but aren't buttons, e.g. Link. */
export const buttonClass = (
    variant: ButtonVariant,
    className?: string,
    size: ButtonSize = "md"
): string => cn(BASE, SIZES[size], VARIANTS[variant], className);
