import type { EventLogoKey } from "@playrates/shared";
import EventLogo from "../../../components/events/EventLogo";
import { cn } from "../../../lib/cn";

/** The show's own logo in the corner of its poster, where it has one. The
 *  corner is shaded, as the art under it can be any colour. */
const PosterLogo = ({
    logo,
    className,
}: {
    logo: EventLogoKey | null;
    className?: string;
}) =>
    logo && (
        <>
            <span
                aria-hidden
                className="absolute inset-0 -z-10 bg-radial-[farthest-side_at_0%_0%] from-black/70 to-transparent"
            />
            <EventLogo
                logo={logo}
                className={cn("absolute text-white", className)}
            />
        </>
    );

export default PosterLogo;
