import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Maximize2 } from "lucide-react";
import { cardClass } from "../../../components/ui/cardClass";
import { figureClass } from "../../../components/ui/figureClass";
import { cn } from "../../../lib/cn";

/**
 * One figure, and what opens from it: a popup with the detail, or the view
 * it comes from. The whole card opens it: a single control is stretched over
 * the card rather than wrapping it, so the card can hold lists and charts,
 * and a screen reader hears "Open total users" rather than everything
 * inside. The mark stands rather than appearing on hover.
 */
const InsightCard = ({
    label,
    value,
    note,
    children,
    onOpen,
    to,
    size = "minor",
}: {
    label: string;
    value?: ReactNode;
    /** Under the figure: what it has done lately, or what it's out of. */
    note?: ReactNode;
    /** Beside a key figure its chart; otherwise whatever the card lists. */
    children?: ReactNode;
    size?: "key" | "minor";
} & (
    { onOpen: () => void; to?: undefined } | { to: string; onOpen?: undefined }
)) => {
    const Mark = to ? ChevronRight : Maximize2;
    const name = `Open ${label.split(" · ")[0]!.toLowerCase()}`;
    const cover =
        "absolute inset-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
    return (
        <section
            className={cardClass(
                "group relative flex min-w-0 flex-col lift hover:-translate-y-px hover:border-strong hover:shadow-lifted"
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <h3 className="text-label text-balance text-content-secondary">
                    {label}
                </h3>
                <Mark
                    size={to ? 16 : 14}
                    aria-hidden
                    className="mt-0.5 shrink-0 text-content-muted transition-colors group-hover:text-brand-text"
                />
            </div>
            {value !== undefined && (
                <div
                    className={cn(
                        "flex items-center gap-5",
                        size === "key" ? "mt-2 h-14" : "mt-2.5"
                    )}
                >
                    <p
                        className={figureClass(
                            size === "key" ? "display" : "lg"
                        )}
                    >
                        {value}
                    </p>
                    {children && (
                        <div className="min-w-0 flex-1">{children}</div>
                    )}
                </div>
            )}
            {note && (
                <p className="mt-2 text-label text-content-muted">{note}</p>
            )}
            {value === undefined && <div className="mt-4">{children}</div>}

            {to ? (
                <Link to={to} aria-label={name} className={cover} />
            ) : (
                <button
                    type="button"
                    onClick={onOpen}
                    aria-haspopup="dialog"
                    aria-label={name}
                    className={cover}
                />
            )}
        </section>
    );
};

export default InsightCard;
