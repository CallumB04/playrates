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
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "../../lib/cn";
import { formatCount } from "../../lib/format";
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
    /** How many things it would show, at the row's end in the list. */
    count?: number;
    /** The choice not to use this at all ("Leave out"). Chosen, the closed
     *  control is drawn open-sided rather than greyed, which would read as
     *  disabled, so what's left out stands apart from what's in. */
    off?: boolean;
    /** Its own solid background once chosen, for a choice with a colour to
     *  it. Its words and marks turn white, so it has to be deep enough. */
    chosenClass?: string;
}

interface DropdownProps {
    options: DropdownOption[];
    /** One value. Ignored when `values` is given. */
    value?: string;
    onChange?: (value: string) => void;
    /** Several at once: a row ticks or unticks and leaves the menu open.
     *  The option whose value is "" is "All", and clears them. */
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
/** How many picks the closed control names before counting the rest. */
const SHOWN_PICKS = 2;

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
    const close = () => {
        // Back to the control, or it's lost with the menu it was in.
        if (listRef.current?.contains(document.activeElement)) {
            triggerRef.current?.focus({ preventScroll: true });
        }
        leave(() => setOpen(false));
    };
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
    /* With several, the closed control names the first two, cut short
       where they don't fit, and counts the rest beside them, quieter:
       "Finished, Mastered +1". */
    const named = picked.slice(0, SHOWN_PICKS).map((o) => o.label);
    const more = picked.length - named.length;
    const selected: DropdownOption | undefined = multi
        ? picked.length === 0
            ? options.find((o) => o.value === "")
            : picked.length === 1
              ? picked[0]
              : {
                    value: "",
                    label: `${named.join(", ")}${more > 0 ? ` +${more}` : ""}`,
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
       replaced on every scroll, which would otherwise steal focus back.
       Focus has to be in the menu for the highlighted option to be read
       out: on the field when there is one, else the list itself. */
    useEffect(() => {
        if (!open || !rect || focused.current) return;
        focused.current = true;
        (searchRef.current ?? listRef.current)?.focus({
            preventScroll: true,
        });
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

    /** Takes the option and closes: what a dropdown does. With several,
     *  a row ticks or unticks and the menu stays, as testers expected a
     *  second pick and lost the menu; "All" clears them and closes. */
    const commit = (index: number) => {
        const option = shown[index];
        if (!option) return;
        if (multi) {
            if (option.value !== "") return toggle(index);
            onValuesChange?.([]);
        } else onChange?.(option.value);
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

    const activeId = shown.length > 0 ? `${listId}-${active}` : undefined;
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
                            {multi && picked.length > 1
                                ? named.join(", ")
                                : (selected?.label ?? placeholder)}
                        </span>
                        {multi && more > 0 && (
                            <span className="shrink-0 font-mono text-label text-content-muted">
                                +{more}
                            </span>
                        )}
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
                        tabIndex={-1}
                        {...aria}
                        aria-multiselectable={multi || undefined}
                        aria-activedescendant={
                            searchable ? undefined : activeId
                        }
                        onKeyDown={searchable ? undefined : onKeyDown}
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
                            popoverClass(
                                // Its highlighted option shows where focus is.
                                "z-[60] max-h-72 overflow-y-auto p-1 outline-none"
                            ),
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
                                    role="combobox"
                                    aria-expanded
                                    aria-controls={listId}
                                    aria-autocomplete="list"
                                    aria-activedescendant={activeId}
                                    placeholder="Search"
                                    aria-label="Filter options"
                                    className="min-w-0 flex-1 bg-transparent text-body-sm text-content placeholder:text-content-muted focus:outline-none"
                                />
                            </li>
                        )}

                        {multi && (
                            // The pointer's way out; Escape, Tab and the
                            // control itself close it from the keyboard.
                            <li
                                aria-hidden
                                className="flex items-center justify-between gap-2 pt-0.5 pr-0.5 pb-1 pl-2.5 text-label-sm text-content-muted"
                            >
                                Pick as many as you like
                                <button
                                    type="button"
                                    tabIndex={-1}
                                    onClick={close}
                                    className="relative grid size-7 cursor-pointer place-items-center rounded-sm text-content-muted transition-colors before:absolute before:-inset-2 before:content-[''] hover:bg-surface-hover hover:text-content"
                                >
                                    <X size={15} />
                                </button>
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
                            const filled = on && option.chosenClass;

                            return (
                                <li key={option.value} role="none">
                                    <button
                                        id={`${listId}-${index}`}
                                        type="button"
                                        role="option"
                                        aria-selected={on}
                                        tabIndex={-1}
                                        onClick={() => commit(index)}
                                        onPointerEnter={() => setActive(index)}
                                        className={cn(
                                            "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-body-sm transition-colors sm:min-h-0",
                                            filled
                                                ? cn(filled, "text-white")
                                                : isActive
                                                  ? "bg-surface-hover text-content"
                                                  : "text-content-secondary",
                                            on && !filled && "text-content"
                                        )}
                                    >
                                        {tickable && (
                                            <span
                                                aria-hidden
                                                className={cn(
                                                    "grid size-4.5 shrink-0 place-items-center rounded-xs border transition-colors",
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
                                                className={cn(
                                                    "shrink-0",
                                                    filled && "text-white"
                                                )}
                                            />
                                        )}
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate">
                                                {option.label}
                                            </span>
                                            {option.hint && (
                                                <span
                                                    className={cn(
                                                        "block truncate text-label-sm",
                                                        filled
                                                            ? "text-white/85"
                                                            : "text-content-muted"
                                                    )}
                                                >
                                                    {option.hint}
                                                </span>
                                            )}
                                        </span>
                                        {option.count !== undefined && (
                                            <>
                                                {/* Keeps the name "Lists 5",
                                                    not "Lists5". */}{" "}
                                                <span
                                                    className={cn(
                                                        "shrink-0 font-mono text-label-sm tabular-nums",
                                                        option.count === 0
                                                            ? "text-content-muted/60"
                                                            : "text-content-muted"
                                                    )}
                                                >
                                                    {formatCount(option.count)}
                                                </span>
                                            </>
                                        )}
                                        {on && !tickable && (
                                            <Check
                                                size={15}
                                                aria-hidden
                                                className={cn(
                                                    "shrink-0",
                                                    filled
                                                        ? "text-white"
                                                        : "text-brand-text"
                                                )}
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
                    Enter or Space ticks or unticks an option. Escape closes.
                </span>
            )}
        </div>
    );
};

export default Dropdown;
