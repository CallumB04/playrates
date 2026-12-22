import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { TokenCoin } from "../../../components/progress/TokenAmount";
import { cn } from "../../../lib/cn";
import { formatCount } from "../../../lib/format";

/** One choice in Your look: a picture, a name, and either wearing it, a
 *  price, or what it takes. */
const LookTile = ({
    label,
    on,
    lock,
    price,
    onClick,
    disabled,
    children,
}: {
    label: string;
    on: boolean;
    lock?: string;
    price?: number;
    onClick: () => void;
    disabled?: boolean;
    children: ReactNode;
}) => (
    <button
        type="button"
        aria-pressed={on}
        disabled={disabled}
        onClick={onClick}
        className={cn(
            "flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-md p-2 lift disabled:cursor-not-allowed",
            "focus-visible:outline-2 focus-visible:outline-brand",
            on ? "bg-brand-subtle ring-2 ring-brand" : "hover:bg-surface-hover"
        )}
    >
        <span
            className={cn(
                "grid w-full place-items-center",
                lock && "opacity-40 grayscale"
            )}
        >
            {children}
        </span>
        <span className="line-clamp-1 text-[11px] text-content-secondary">
            {label}
        </span>
        {lock ? (
            <span className="inline-flex items-center gap-0.5 text-[10px] whitespace-nowrap text-content-muted">
                <Lock size={9} aria-hidden />
                {lock}
            </span>
        ) : price !== undefined ? (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-content">
                <TokenCoin className="size-3" />
                {formatCount(price)}
            </span>
        ) : on ? (
            <span className="text-[10px] font-medium text-brand-text">
                Active
            </span>
        ) : (
            // Keeps the row of tiles level whatever each says.
            <span aria-hidden className="h-[15px]" />
        )}
    </button>
);

export default LookTile;
