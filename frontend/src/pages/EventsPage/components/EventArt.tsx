import { igdbSized } from "@playrates/shared";
import { cn } from "../../../lib/cn";

/** A picture filling a poster, darkened where the words are. The poster is
 *  `dark` whatever the theme, as what's under them is. */
const EventArt = ({
    url,
    size,
    className,
}: {
    url: string | null;
    size: "1080p" | "screenshot_big";
    className?: string;
}) => (
    <span aria-hidden className="absolute inset-0 -z-10">
        {url && (
            <img
                src={igdbSized(url, size)}
                alt=""
                decoding="async"
                className={cn(
                    "size-full object-cover transition-transform duration-500 ease-[var(--ease-glide)] group-hover:scale-[1.03] motion-reduce:transition-none",
                    className
                )}
            />
        )}
        <span className="absolute inset-0 bg-linear-to-t from-surface via-surface/65 to-surface/5" />
    </span>
);

export default EventArt;
