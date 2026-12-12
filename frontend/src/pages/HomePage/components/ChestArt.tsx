import { cn } from "../../../lib/cn";

// Tipped back on its hinge, as if seen a little from the front.
const LID_OPEN = "translate(-3px, -13px) rotate(-22deg) skewX(-8deg)";

/**
 * The chest, drawn: a violet box bound in gold, its lid on a hinge at the
 * back. Open, the lid stands tilted back and light shows from inside;
 * `fresh` plays the opening once.
 */
const ChestArt = ({
    open,
    fresh,
    className,
}: {
    open: boolean;
    fresh: boolean;
    className?: string;
}) => (
    <svg
        viewBox="0 0 96 88"
        aria-hidden
        className={cn("metal-gold overflow-visible", className)}
    >
        <defs>
            <linearGradient id="chest-wood" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#7d5cff" />
                <stop offset="1" stopColor="#3a2499" />
            </linearGradient>
            <linearGradient id="chest-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="var(--metal-hi)" />
                <stop offset="0.5" stopColor="var(--metal-mid)" />
                <stop offset="1" stopColor="var(--metal-lo)" />
            </linearGradient>
            <radialGradient id="chest-light" cx="0.5" cy="0.6" r="0.5">
                <stop offset="0" stopColor="#fff3c4" stopOpacity="0.95" />
                <stop offset="1" stopColor="#f2c94c" stopOpacity="0" />
            </radialGradient>
        </defs>

        <ellipse cx="48" cy="84" rx="34" ry="3.5" fill="black" opacity="0.25" />

        {open && (
            <ellipse
                cx="48"
                cy="40"
                rx="40"
                ry="26"
                fill="url(#chest-light)"
                className={cn(fresh && "animate-chest-glow")}
                style={{ transformOrigin: "48px 44px" }}
            />
        )}

        {/* The body: wood, then its gold bands and lock plate. */}
        <rect
            x="12"
            y="40"
            width="72"
            height="42"
            rx="6"
            fill="url(#chest-wood)"
        />
        <rect x="12" y="40" width="72" height="5" fill="url(#chest-gold)" />
        <rect x="22" y="40" width="6" height="42" fill="url(#chest-gold)" />
        <rect x="68" y="40" width="6" height="42" fill="url(#chest-gold)" />
        <rect
            x="40"
            y="46"
            width="16"
            height="16"
            rx="3"
            fill="url(#chest-gold)"
        />
        <circle cx="48" cy="53" r="2.2" fill="var(--metal-ink)" />
        <rect
            x="47"
            y="54"
            width="2"
            height="5"
            rx="1"
            fill="var(--metal-ink)"
        />
        <rect
            x="12"
            y="40"
            width="72"
            height="42"
            rx="6"
            fill="none"
            stroke="white"
            strokeOpacity="0.18"
        />

        {/* The lid, hinged at its back edge. */}
        <g
            className={cn(open && fresh && "animate-chest-lid")}
            style={{
                transformOrigin: "48px 40px",
                transform: open ? LID_OPEN : undefined,
            }}
        >
            <path
                d="M12 40 V30 C12 18 26 12 48 12 C70 12 84 18 84 30 V40 Z"
                fill="url(#chest-wood)"
            />
            <path
                d="M12 40 V30 C12 18 26 12 48 12 C70 12 84 18 84 30 V40 Z"
                fill="none"
                stroke="white"
                strokeOpacity="0.22"
            />
            <path d="M22 40 V17.5 L28 15.6 V40 Z" fill="url(#chest-gold)" />
            <path d="M68 40 V15.6 L74 17.5 V40 Z" fill="url(#chest-gold)" />
            <rect x="12" y="36" width="72" height="4" fill="url(#chest-gold)" />
            <path
                d="M20 24 C26 18 36 16 48 16"
                fill="none"
                stroke="white"
                strokeOpacity="0.35"
                strokeWidth="2"
                strokeLinecap="round"
            />
        </g>
    </svg>
);

export default ChestArt;
