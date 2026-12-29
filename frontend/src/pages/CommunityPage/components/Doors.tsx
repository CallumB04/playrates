import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Megaphone, UserPlus, Users } from "lucide-react";
import { SiDiscord } from "@icons-pack/react-simple-icons";
import type { PatchNotesSummary } from "@playrates/shared";
import { threadPath } from "../../../components/community/paths";
import { useInviteFor } from "../../../components/progress/useInviteFor";
import { useAuth } from "../../../contexts/AuthContext";
import { cardClass } from "../../../components/ui/cardClass";
import { DISCORD_INVITE_URL } from "../../../constants/brand";
import { cn } from "../../../lib/cn";

const DOOR =
    "group/door flex min-h-12 min-w-0 items-center gap-3 rounded-sm px-3 text-body-sm font-medium text-content lift hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand";

const Mark = ({
    icon: Icon,
    className = "text-content-secondary",
}: {
    icon: ComponentType<{ size?: number; className?: string }>;
    className?: string;
}) => <Icon size={19} aria-hidden className={cn("shrink-0", className)} />;

const Words = ({ children }: { children: ReactNode }) => (
    <>
        <span className="flex-1">{children}</span>
        <ChevronRight
            size={16}
            aria-hidden
            className="shrink-0 text-content-muted"
        />
    </>
);

const InviteDoor = () => {
    const { ready, open, sheet } = useInviteFor(useAuth().user);
    if (!ready) return null;
    return (
        <>
            <button
                type="button"
                onClick={open}
                className={cn(DOOR, "cursor-pointer text-left")}
            >
                <Mark icon={UserPlus} className="text-accent-content" />
                <Words>Invite friends</Words>
            </button>
            {sheet}
        </>
    );
};

/** The ways on from the community: the patch notes, people, the Discord. */
const Doors = ({
    notes,
    invite = false,
    className,
}: {
    notes: PatchNotesSummary | undefined;
    /** Where there's no card of its own beside it. */
    invite?: boolean;
    className?: string;
}) => (
    <nav
        aria-label="More of the community"
        className={cardClass(cn("flex-col p-1.5", className), {
            padding: "none",
        })}
    >
        <Link
            // The patch notes are the first thread there is, so there's
            // nowhere to go until it's known which.
            to={notes ? threadPath(notes.thread.id) : "/community"}
            className={DOOR}
        >
            <Mark icon={Megaphone} className="text-accent-content" />
            <span className="flex-1">Patch notes</span>
            {notes?.latest?.title && (
                <span className="max-w-24 truncate font-mono text-label text-accent-content">
                    {notes.latest.title}
                </span>
            )}
        </Link>
        {invite && <InviteDoor />}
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
