import { Link } from "react-router-dom";
import { Pencil, Plus, Shield } from "lucide-react";
import type { AboutField, Profile } from "@playrates/shared";
import { useNotify } from "../../../contexts/NotificationContext";
import {
    ABOUT_ROWS,
    aboutLines,
    linkLabel,
    steamLabel,
    channelLabel,
} from "../lib/about";
import { cn } from "../../../lib/cn";
import Section from "./Section";

interface AboutCardProps {
    /** The About fields and facts here are only those this viewer may see. */
    profile: Profile;
    /** Set on your own profile. Who sees each line is chosen in Settings:
     *  a picker beside every line made the card a wall of controls. */
    owner?: {
        onEdit: () => void;
        /** Hiding when you're online hides when you were, too. */
        hideOnline: boolean;
    };
    /** When the viewer and this member became friends, if they are. */
    friendsSince?: string;
}

const LINK_ROWS = ABOUT_ROWS.filter((row) => row.group === "socials");

/* A small raised surface rather than an underline: these leave the page,
   or copy, and should look pressable. 32px tall, its touch grown to 44. */
const CHIP =
    "relative inline-flex h-8 max-w-full min-w-0 items-center gap-1.5 rounded-sm border border-subtle bg-surface-sunken/60 px-2.5 text-body-sm text-content lift " +
    "hover:border-strong hover:bg-surface-hover before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const ICON_BUTTON =
    "grid size-11 place-items-center rounded-sm text-content-muted lift " +
    "hover:bg-surface-hover hover:text-content " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const LinkChip = ({ field, value }: { field: AboutField; value: string }) => {
    const notify = useNotify();
    const {
        icon: Icon,
        label,
        copy,
    } = LINK_ROWS.find((r) => r.field === field)!;
    const inner = (text: string) => (
        <>
            <Icon size={14} aria-hidden className="shrink-0" />
            <span className="truncate">{text}</span>
        </>
    );
    // A name isn't an address, so the chip copies it instead.
    if (copy) {
        return (
            <button
                type="button"
                aria-label={`Copy ${label} ${copy} ${value}`}
                onClick={() =>
                    void navigator.clipboard.writeText(value).then(
                        () => notify(`Copied ${value}`, "success", "low"),
                        () => notify(`Couldn’t copy ${value}`, "error")
                    )
                }
                className={cn(CHIP, "cursor-pointer")}
            >
                {inner(value)}
            </button>
        );
    }
    return (
        <a
            href={value}
            target="_blank"
            // Off the site, and nothing to vouch for: no referrer, no ranking.
            rel="noopener noreferrer nofollow ugc"
            className={CHIP}
        >
            {inner(
                field === "website"
                    ? linkLabel(value)
                    : field === "steam"
                      ? steamLabel(value)
                      : channelLabel(value)
            )}
        </a>
    );
};

/** Who they are, in their words: the bio, then a short ledger of what
 *  they've chosen to share, then where else to find them. The same to its
 *  owner as to anyone, with the way to change it. */
const AboutCard = ({ profile, owner, friendsSince }: AboutCardProps) => {
    const lines = aboutLines(profile, {
        hideOnline: owner?.hideOnline,
        friendsSince,
    });
    const links = LINK_ROWS.filter(({ field }) => profile.about[field]);

    if (!owner && !profile.bio && lines.length === 0 && links.length === 0)
        return null;

    return (
        <Section
            title="About"
            trailing={
                owner && (
                    <span className="mr-1 flex items-center">
                        <Link
                            to="/settings?section=privacy"
                            aria-label="Privacy settings"
                            title="Privacy settings"
                            className={ICON_BUTTON}
                        >
                            <Shield size={16} aria-hidden />
                        </Link>
                        <button
                            type="button"
                            onClick={owner.onEdit}
                            aria-label="Edit your About"
                            title="Edit your About"
                            className={cn(ICON_BUTTON, "cursor-pointer")}
                        >
                            <Pencil size={16} aria-hidden />
                        </button>
                    </span>
                )
            }
        >
            <div className="flex flex-col gap-4">
                {profile.bio ? (
                    <p className="text-body text-pretty [overflow-wrap:anywhere] text-content-secondary">
                        {profile.bio}
                    </p>
                ) : (
                    owner && (
                        <button
                            type="button"
                            onClick={owner.onEdit}
                            className="-my-2 inline-flex min-h-11 cursor-pointer items-center gap-2 self-start rounded-sm text-body text-content-secondary transition-colors hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                        >
                            <Plus size={16} aria-hidden />
                            Say a little about yourself
                        </button>
                    )
                )}

                {lines.length > 0 && (
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-body leading-normal">
                        {lines.map(({ key, label, value, live }) => (
                            /* `contents` so each line's cells sit in the one
                               grid: the labels share a column however long
                               they run. */
                            <div key={key} className="contents">
                                <dt className="text-content-muted">{label}</dt>
                                <dd
                                    className={cn(
                                        "min-w-0 break-words",
                                        live ? "text-success" : "text-content"
                                    )}
                                >
                                    {value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}

                {links.length > 0 && (
                    <ul aria-label="Links" className="flex flex-wrap gap-2">
                        {links.map(({ field }) => (
                            <li key={field} className="flex min-w-0">
                                <LinkChip
                                    field={field}
                                    value={profile.about[field]!}
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </Section>
    );
};

export default AboutCard;
