/**
 * The chest as a line icon, to sit beside the header's other glyphs; open,
 * its lid tips back on the hinge.
 */
const ChestGlyph = ({ open, size = 20 }: { open: boolean; size?: number }) => (
    <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        aria-hidden
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="overflow-visible"
    >
        <g transform={open ? "rotate(-24 3 11)" : undefined}>
            <path d="M3 11V9a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v2" />
        </g>
        <path d="M3 11h18v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <path d="M12 11v3" />
    </svg>
);

export default ChestGlyph;
