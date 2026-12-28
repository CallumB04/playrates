import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Megaphone, Users } from "lucide-react";
import { SiDiscord } from "@icons-pack/react-simple-icons";
import type { PatchNotesSummary } from "@playrates/shared";
import { threadPath } from "../../../components/community/paths";
import { cardClass } from "../../../components/ui/cardClass";
import { DISCORD_INVITE_URL } from "../../../constants/brand";
import { cn } from "../../../lib/cn";

/* Three across a phone, each its mark over its words, and a row each from
   lg, beside the threads. */
const DOOR =
    "group/door flex min-h-19 min-w-0 flex-1 flex-col items-center justify-center gap-1.5 rounded-sm px-0 text-center text-label text-content lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:text-body-sm lg:min-h-12 lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-left lg:font-medium";

const Mark = ({
    icon: Icon,
    className = "text-content-secondary",
}: {
    icon: ComponentType<{ size?: number; className?: string }>;
    className?: string;
}) => <Icon size={19} aria-hidden className={cn("shrink-0", className)} />;

const Words = ({ children }: { children: ReactNode }) => (
    <>
        <span className="lg:flex-1">{children}</span>
        <ChevronRight
            size={16}
            aria-hidden
            className="shrink-0 text-content-muted max-lg:hidden"
        />
    </>
);

/** The ways on from the community: the patch notes, people, the Discord. */
const Doors = ({
    notes,
    className,
}: {
    notes: PatchNotesSummary | undefined;
    className?: string;
}) => (
    <nav
        aria-label="More of the community"
        className={cardClass(cn("p-1.5", className), { padding: "none" })}
    >
        <Link
            // The patch notes are the first thread there is, so there's
            // nowhere to go until it's known which.
            to={notes ? threadPath(notes.thread.id) : "/community"}
            className={DOOR}
        >
            <Mark icon={Megaphone} className="text-accent-content" />
            <span className="lg:flex-1">Patch notes</span>
            {notes?.latest?.title && (
                <span className="max-w-24 truncate font-mono text-label text-accent-content max-lg:hidden">
                    {notes.latest.title}
                </span>
            )}
        </Link>
        <Link to="/people" className={DOOR}>
            <Mark icon={Users} />
            <Words>Find people</Words>
        </Link>
        <a
            href={DISCORD_INVITE_URL}
            target="_blank"
            rel="noreferrer noopener"
            className={DOOR}
        >
            <Mark icon={SiDiscord} />
            <Words>Join the Discord</Words>
        </a>
    </nav>
);

export default Doors;
