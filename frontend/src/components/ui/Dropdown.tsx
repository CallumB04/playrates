import {
    useEffect,
    useId,
    useRef,
    useState,
    type ComponentType,
    type KeyboardEvent,
    type ReactNode,
    type SVGProps,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "../../lib/cn";
import { fieldClass } from "./fieldClass";
import { useDismiss } from "../../hooks/useDismiss";
import { menuAcross, popoverClass } from "./popover";
import { useExit } from "../../hooks/useExit";

type IconProps = SVGProps<SVGSVGElement> & { size?: number | string };

export interface DropdownOption {
    value: string;
    label: string;
    /** Optional mark shown in the list and on the closed control. */
    icon?: ComponentType<IconProps>;
    /** A second line in the list, for options that need explaining. */
    hint?: string;
    /** The choice not to use this at all ("Leave out"). Chosen, the closed
     *  control is drawn open-sided rather than greyed, which would read as
     *  disabled, so what's left out stands apart from what's in. */
    off?: boolean;
}

interface DropdownProps {
    options: DropdownOption[];
    /** One value. Ignored when `values` is given. */
    value?: string;
    onChange?: (value: string) => void;
    /** Several at once. An option's name still takes it alone and closes
     *  the menu, as with one; its tick box adds it to the rest and leaves
     *  the menu open. The option whose value is "" is "All", and clears
     *  them. */
    values?: string[];
    onValuesChange?: (values: string[]) => void;
    /** Shown when the value matches no option. */
    placeholder?: string;
    /** Muted words before the value on the closed control, "Sort by" say:
     *  the label of a dropdown standing alone, with no label above it. Not
     *  in the menu, where the options speak for themselves. */
    lead?: string;
    className?: string;
    /** Width of the popover, at least the trigger's. Defaults to the
     *  trigger's width. */
    menuClassName?: string;
    /** Adds a filter field to the menu. For lists too long to scan. */
    searchable?: boolean;
    /** Replaces the field skin on the closed control, for a trigger that has
     *  to look like something other than a form field. */
    triggerClassName?: string;
    /** Replaces what the closed control shows, chevron included. The menu,
     *  keyboard handling and portalling stay here. */
    renderTrigger?: (
        selected: DropdownOption | undefined,
        open: boolean
    ) => ReactNode;
    disabled?: boolean;
    /** Called as the menu opens, before anything is chosen in it. */
    onOpen?: () => void;
    /** Opens as it appears, for a press elsewhere that asked for this
     *  choice, with focus on it so the keyboard can make it. */
    openOnMount?: boolean;
    id?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
}

/**
 * The project's dropdown. A native `<select>` can't show an icon, a hint line
 * or a tick, so this owns the menu — which means the keyboard handling is
 * ours too: arrows move, Enter and Space commit, Escape closes, Home and End
 * jump to the ends.
 */
const Dropdown = ({
    options,
    value = "",
    onChange,
    values,
    onValuesChange,
    placeholder = "Select",
    lead,
    className,
    menuClassName,
    searchable = false,
    triggerClassName,
    renderTrigger,
    disabled = false,
    onOpen,
    openOnMount = false,
    id,
    ...aria
}: DropdownProps) => {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);

    /* After the popup it sits in has risen: measured mid-rise, the menu
       would hang where the trigger was on the way up. */
    useEffect(() => {
        if (!openOnMount) return;
        const timer = window.setTimeout(() => {
            triggerRef.current?.focus();
            onOpen?.();
            setOpen(true);
        }, 300);
        return () => window.clearTimeout(timer);
        // Once, as it mounts.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const openMenu = () => {
        onOpen?.();
        setOpen(true);
    };
    const [active, setActive] = useState(0);
    const [query, setQuery] = useState("");
    const [rect, setRect] = useState<DOMRect | null>(null);
    const wrapRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const { leaving, leave } = useExit(listRef);
    const close = () => leave(() => setOpen(false));
    const searchRef = useRef<HTMLInputElement>(null);
    const focused = useRef(false);
    const listId = useId();

    const multi = values !== undefined;
    const picked = multi
        ? options.filter((o) => o.value !== "" && values.includes(o.value))
        : [];
    const isSelected = (option: DropdownOption) =>
        multi
            ? option.value === ""
                ? picked.length === 0
                : values.includes(option.value)
            : option.value === value;
    /* With several, the closed control names the first and counts the
       rest: "Nintendo DS +1". */
    const selected: DropdownOption | undefined = multi
        ? picked.length === 0
            ? options.find((o) => o.value === "")
            : picked.length === 1
              ? picked[0]
              : {
                    value: "",
                    label: `${picked[0]!.label} +${picked.length - 1}`,
                }
        : options.find((o) => o.value === value);
    const instructionsId = useId();

    /* Arrowing and committing act on what is on screen, so every index below
       is into the filtered list rather than the full one. */
    const needle = query.trim().toLowerCase();
    const shown = needle
        ? options.filter((o) => o.label.toLowerCase().includes(needle))
        : options;

    const selectedIndex = shown.findIndex(isSelected);

    // Opening lands on what is already chosen, not on the first option.
    useEffect(() => {
        if (!open) {
            focused.current = false;
            return setQuery("");
        }
        setActive(selectedIndex >= 0 ? selectedIndex : 0);
        // Only on open: re-running on every keystroke would fight the filter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    /* The menu is portalled and waits on the trigger's box, so the field does
       not exist on the render that opened it. Once per opening: `rect` is
       replaced on every scroll, which would otherwise steal focus back. */
    useEffect(() => {
        if (!open || !rect || focused.current) return;
        focused.current = true;
        searchRef.current?.focus();
    }, [open, rect]);

    // A narrowing filter can leave the highlight past the end of the list.
    useEffect(() => {
        setActive((i) => Math.min(i, Math.max(0, shown.length - 1)));
    }, [shown.length]);

    /* The menu is portalled out of the trigger, so both count as inside.
       Escape is the keyboard handler's: a document listener would also close
       a modal the dropdown sits in. */
    useDismiss([wrapRef, listRef], close, { enabled: open });

    useEffect(() => {
        if (!open) return;

        // Portalled, so it doesn't move with the trigger — track it.
        const track = () => {
            const box = wrapRef.current?.getBoundingClientRect();
            if (box) setRect(box);
        };

        track();
        window.addEventListener("resize", track);
        window.addEventListener("scroll", track, true);
        return () => {
            window.removeEventListener("resize", track);
            window.removeEventListener("scroll", track, true);
        };
    }, [open]);

    // Keep the highlighted option in view when arrowing past the fold.
    useEffect(() => {
        if (!open) return;
        // The search field and the tick hint come before the options.
        const offset = (searchable ? 1 : 0) + (multi ? 1 : 0);
        listRef.current?.children[active + offset]?.scrollIntoView({
            block: "nearest",
        });
    }, [open, active, searchable, multi]);

    /** Takes the option alone, and closes: what a dropdown does. */
    const commit = (index: number) => {
        const option = shown[index];
        if (!option) return;
        if (multi) onValuesChange?.(option.value === "" ? [] : [option.value]);
        else onChange?.(option.value);
        close();
    };

    /** Ticks or unticks it beside the rest, and leaves the menu open. */
    const toggle = (index: number) => {
        const option = shown[index];
        if (!option || !multi) return;
        if (option.value === "") return onValuesChange?.([]);
        const next = values.includes(option.value)
            ? values.filter((v) => v !== option.value)
            : [...values, option.value];
        // In the menu's order, so the same choice always reads the same.
        onValuesChange?.(
            options.map((o) => o.value).filter((v) => next.includes(v))
        );
    };

    const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (disabled) return;

        if (!open) {
            if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
                event.preventDefault();
                openMenu();
            }
            return;
        }

        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                return setActive((i) => Math.min(shown.length - 1, i + 1));
            case "ArrowUp":
                event.preventDefault();
                return setActive((i) => Math.max(0, i - 1));
            case "Home":
                event.preventDefault();
                return setActive(0);
            case "End":
                event.preventDefault();
                return setActive(shown.length - 1);
            case "Enter":
                event.preventDefault();
                return commit(active);
            case " ":
                // A space is a character while typing a filter.
                if (searchable && query) return;
                event.preventDefault();
                return multi ? toggle(active) : commit(active);
            case "Escape":
                event.preventDefault();
                return close();
            case "Tab":
                return close();
        }
    };

    const SelectedIcon = selected?.icon;
    const across = rect
        ? menuAcross(rect, window.innerWidth, !!menuClassName)
        : {};
    // Flip above the trigger when there is no room below.
    const above =
        !!rect && window.innerHeight - rect.bottom < 280 && rect.top > 280;

    return (
        <div ref={wrapRef} className={cn("relative", className)}>
            <button
                ref={triggerRef}
                type="button"
                id={id}
                disabled={disabled}
                onClick={() => (open ? close() : openMenu())}
                onKeyDown={onKeyDown}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                aria-describedby={multi ? instructionsId : undefined}
                {...aria}
                className={
                    triggerClassName
                        ? cn(
                              "cursor-pointer text-left",
                              disabled && "cursor-not-allowed",
                              triggerClassName
                          )
                        : fieldClass(
                              cn(
                                  "flex cursor-pointer items-center gap-2 pr-9 text-left",
                                  selected?.off &&
                                      "border-dashed border-content-muted/70 bg-transparent text-content-secondary",
                                  open && "border-brand shadow-glow",
                                  disabled && "cursor-not-allowed"
                              )
                          )
                }
            >
                {renderTrigger ? (
                    renderTrigger(selected, open)
                ) : (
                    <>
                        {lead && (
                            <span
                                aria-hidden
                                className="shrink-0 text-label text-content-muted"
                            >
                                {lead}
                            </span>
                        )}
                        {SelectedIcon && (
                            <SelectedIcon
                                size={15}
                                aria-hidden
                                className="shrink-0 text-content-secondary"
                            />
                        )}
                        <span
                            className={cn(
                                "truncate",
                                !selected && "text-content-muted"
                            )}
                        >
                            {selected?.label ?? placeholder}
                        </span>
                        <ChevronDown
                            size={14}
                            aria-hidden
                            className={cn(
                                "pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-content-muted transition-transform duration-200",
                                open && "rotate-180"
                            )}
                        />
                    </>
                )}
            </button>

            {open &&
                rect &&
                createPortal(
                    <ul
                        ref={listRef}
                        data-leaving={leaving || undefined}
                        id={listId}
                        role="listbox"
                        aria-multiselectable={multi || undefined}
                        aria-activedescendant={`${listId}-${active}`}
                        /* Fixed and portalled to the body, or a modal clips the
                           menu and counts it toward its scroll height. */
                        style={{
                            position: "fixed",
                            ...across,
                            ...(above
                                ? { bottom: window.innerHeight - rect.top + 6 }
                                : { top: rect.bottom + 6 }),
                            // Grown from the trigger's edge it hangs off.
                            ["--pop-origin" as string]: `${above ? "bottom" : "top"} ${
                                "right" in across
                                    ? "right"
                                    : menuClassName
                                      ? "left"
                                      : "center"
                            }`,
                        }}
                        className={cn(
                            popoverClass("z-[60] max-h-72 overflow-y-auto p-1"),
                            menuClassName
                        )}
                    >
                        {searchable && (
                            <li className="sticky top-0 z-10 mb-1 flex items-center gap-2 rounded-sm bg-surface-raised px-2.5 py-1.5">
                                <Search
                                    size={13}
                                    aria-hidden
                                    className="shrink-0 text-content-muted"
                                />
                                <input
                                    ref={searchRef}
                                    value={query}
                                    onChange={(e) => {
                                        setQuery(e.target.value);
                                        setActive(0);
                                    }}
                                    onKeyDown={onKeyDown}
                                    placeholder="Search"
                                    aria-label="Filter options"
                                    className="min-w-0 flex-1 bg-transparent text-body-sm text-content placeholder:text-content-muted focus:outline-none"
                                />
                            </li>
                        )}

                        {multi && (
                            <li
                                aria-hidden
                                className="px-2.5 pt-1.5 pb-1 text-label-sm text-content-muted"
                            >
                                Tick to pick more than one
                            </li>
                        )}

                        {shown.length === 0 && (
                            <li className="px-2.5 py-3 text-body-sm text-content-muted">
                                Nothing matches “{query}”.
                            </li>
                        )}

                        {shown.map((option, index) => {
                            const Icon = option.icon;
                            const on = isSelected(option);
                            const isActive = index === active;
                            const tickable = multi && option.value !== "";

                            return (
                                <li
                                    key={option.value}
                                    id={`${listId}-${index}`}
                                >
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={on}
                                        tabIndex={-1}
                                        onClick={() => commit(index)}
                                        onPointerEnter={() => setActive(index)}
                                        className={cn(
                                            "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-body-sm transition-colors sm:min-h-0",
                                            isActive
                                                ? "bg-surface-hover text-content"
                                                : "text-content-secondary",
                                            on && "text-content"
                                        )}
                                    >
                                        {tickable && (
                                            // Its own target: the name takes
                                            // the option alone, this adds it.
                                            <span
                                                aria-hidden
                                                onClick={(event) => {
                                                    event.stopPropagation();
                                                    toggle(index);
                                                }}
                                                className={cn(
                                                    "relative grid size-4.5 shrink-0 place-items-center rounded-xs border transition-colors before:absolute before:-inset-3 before:content-['']",
                                                    on
                                                        ? "border-action bg-action text-action-ink"
                                                        : "border-strong bg-surface"
                                                )}
                                            >
                                                {on && (
                                                    <Check
                                                        size={12}
                                                        strokeWidth={3}
                                                    />
                                                )}
                                            </span>
                                        )}
                                        {Icon && (
                                            <Icon
                                                size={15}
                                                aria-hidden
                                                className="shrink-0"
                                            />
                                        )}
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate">
                                                {option.label}
                                            </span>
                                            {option.hint && (
                                                <span className="block truncate text-label-sm text-content-muted">
                                                    {option.hint}
                                                </span>
                                            )}
                                        </span>
                                        {on && !tickable && (
                                            <Check
                                                size={15}
                                                aria-hidden
                                                className="shrink-0 text-brand-text"
                                            />
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>,
                    document.body
                )}
            {multi && (
                <span id={instructionsId} className="sr-only">
                    Space ticks or unticks an option. Enter picks only that one.
                </span>
            )}
        </div>
    );
};

export default Dropdown;
