import { useId, useRef, useState, type ReactNode } from "react";
import { EllipsisVertical } from "lucide-react";
import { MENU_ITEM } from "../layout/menuItem";
import { useDismiss } from "../../hooks/useDismiss";
import { cn } from "../../lib/cn";
import { buttonClass } from "./buttonClass";
import { popoverClass } from "./popover";

export interface MoreMenuItem {
    label: string;
    icon?: ReactNode;
    onSelect: () => void;
    tone?: "danger";
}

/**
 * The things done less often, behind one button: each named in words,
 * where a row of bare icons asked to be guessed at.
 */
const MoreMenu = ({
    label,
    items,
    size = "sm",
    className,
}: {
    /** What the button is called when read aloud: "More for Sam". */
    label: string;
    items: MoreMenuItem[];
    /** `touch` beside 48px buttons. */
    size?: "sm" | "touch";
    className?: string;
}) => {
    const [open, setOpen] = useState(false);
    const wrap = useRef<HTMLDivElement>(null);
    const menuId = useId();
    useDismiss([wrap], () => setOpen(false), { enabled: open, escape: true });

    if (items.length === 0) return null;

    return (
        <div ref={wrap} className={cn("relative", className)}>
            <button
                type="button"
                aria-label={label}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                onClick={() => setOpen((was) => !was)}
                className={buttonClass(
                    "secondary",
                    size === "touch"
                        ? "size-12 shrink-0 px-0!"
                        : "max-sm:size-11 max-sm:px-0",
                    size
                )}
            >
                <EllipsisVertical
                    size={size === "touch" ? 19 : 16}
                    aria-hidden
                />
            </button>
            {open && (
                <div
                    id={menuId}
                    role="menu"
                    className={popoverClass(
                        "absolute top-[calc(100%+0.4rem)] right-0 z-40 w-52 p-1.5 [--pop-origin:top_right]"
                    )}
                >
                    {items.map((item) => (
                        <button
                            key={item.label}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                item.onSelect();
                            }}
                            className={cn(
                                MENU_ITEM,
                                "cursor-pointer",
                                item.tone === "danger" &&
                                    "text-danger hover:text-danger"
                            )}
                        >
                            {item.icon}
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MoreMenu;
