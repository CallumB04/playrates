import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

interface SectionProps {
    /** For a link to it. */
    id?: string;
    title: string;
    /** The right of its heading: one control, or the way to the rest. */
    trailing?: ReactNode;
    children: ReactNode;
}

/** One part of a profile, on the page itself rather than in a box: what's
 *  in it is art already. */
const Section = ({ id, title, trailing, children }: SectionProps) => (
    <section id={id} className="@container min-w-0 scroll-mt-24">
        <header className="mb-3.5 flex min-h-8 items-center justify-between gap-4">
            <h2 className="font-display text-section text-content">{title}</h2>
            {/* Its height past the heading's is for a thumb, not the eye. */}
            {trailing && (
                <span className="-my-1.5 -mr-3 flex shrink-0 items-center">
                    {trailing}
                </span>
            )}
        </header>
        {children}
    </section>
);

/** On to the whole of what a section shows the start of. */
export const SeeAll = ({
    to,
    label,
    children,
}: {
    to: string;
    /** For the ear: "See all 12 on their wishlist". */
    label: string;
    children: ReactNode;
}) => (
    <Link
        to={to}
        aria-label={label}
        className="group/all inline-flex min-h-11 items-center gap-1.5 rounded-sm px-3 text-body-sm text-content-secondary transition-colors hover:text-content focus-visible:outline-2 focus-visible:outline-brand"
    >
        {children}
        <ArrowRight
            size={15}
            aria-hidden
            className="transition-transform group-hover/all:translate-x-0.5"
        />
    </Link>
);

export default Section;
