import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import {
    groupedItems,
    isExternalHref,
    paragraphsOf,
    PATCH_NOTE_GROUP_NAMES,
    type PatchNote,
    type PatchNoteItem,
} from "@playrates/shared";
import ShowMoreToggle from "../../ui/ShowMoreToggle";
import { cn } from "../../../lib/cn";
import { withLinks } from "../withLinks";
import { previewOf, tallyOf } from "./chapters";
import { KIND_TONES } from "./kindTones";

type Size = "large" | "small";

const PREVIEW: Record<Size, number> = { large: 8, small: 4 };

const LINKED =
    "underline decoration-strong underline-offset-4 hover:decoration-brand " +
    // The line of text is short of a finger's height; the room round it isn't.
    "relative before:absolute before:-inset-y-2 before:inset-x-0 before:content-[''] " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** One change, as said. Its kind is the heading it sits under. */
const Change = ({ item }: { item: PatchNoteItem }) => {
    if (!item.link) return item.text;
    return isExternalHref(item.link) ? (
        <a
            href={item.link}
            target="_blank"
            rel="noreferrer noopener"
            className={LINKED}
        >
            {item.text}
            <ArrowUpRight
                size={15}
                aria-hidden
                className="ml-1 inline text-content-muted"
            />
        </a>
    ) : (
        <Link to={item.link} className={LINKED}>
            {item.text}
        </Link>
    );
};

const Prose = ({ text }: { text: string | null }) =>
    paragraphsOf(text).map((p, i) => (
        // rich-text for its links, styled as they are in any message.
        <p
            key={i}
            className="rich-text max-w-prose text-body whitespace-pre-line text-content-secondary"
        >
            {withLinks(p)}
        </p>
    ));

/** A release's words: its messages, and its changes under a heading for each
 *  kind: new first, then improved, fixed, removed and the rest. A long one
 *  opens on its first few and says what else is in it. */
const PatchNoteView = ({
    note,
    showTitle = true,
    size = "large",
    className,
}: {
    note: PatchNote;
    /** Off where the title is drawn above it, as the release's heading. */
    showTitle?: boolean;
    /** Small, for a release on a bigger one. */
    size?: Size;
    className?: string;
}) => {
    const [open, setOpen] = useState(false);
    const small = size === "small";
    const Kind = small ? "h4" : "h3";
    const { shown, rest } = previewOf(note.items, PREVIEW[size]);

    return (
        <div
            className={cn(
                "flex flex-col",
                small ? "gap-4" : "gap-6",
                className
            )}
        >
            {showTitle && (
                <h2 className="font-display text-section text-content">
                    {note.title}
                </h2>
            )}
            <Prose text={note.intro} />
            {note.items.length > 0 && (
                <div className={cn("flex flex-col", small ? "gap-4" : "gap-6")}>
                    {groupedItems(open ? note.items : shown).map(
                        ({ kind, items }) => (
                            <section
                                key={kind}
                                className="grid gap-x-6 gap-y-2 sm:grid-cols-[5.5rem_minmax(0,1fr)]"
                            >
                                <Kind
                                    className={cn(
                                        "font-display font-semibold",
                                        small
                                            ? "text-body-sm leading-6"
                                            : "text-body leading-7",
                                        KIND_TONES[kind].ink
                                    )}
                                >
                                    {PATCH_NOTE_GROUP_NAMES[kind]}
                                </Kind>
                                <ul
                                    className={cn(
                                        "flex flex-col",
                                        small ? "gap-2" : "gap-3"
                                    )}
                                >
                                    {items.map((item, i) => (
                                        <li
                                            key={i}
                                            className={cn(
                                                "relative max-w-[62ch] pl-4.5",
                                                "before:absolute before:left-0 before:size-1.5 before:rounded-full before:content-['']",
                                                KIND_TONES[kind].bullet,
                                                small
                                                    ? "text-body-sm leading-6 text-content-secondary before:top-[9px]"
                                                    : "leading-7 before:top-[11px]",
                                                !small &&
                                                    (kind === "feature"
                                                        ? "text-base font-medium text-content sm:text-[17px]"
                                                        : "text-body text-content-secondary")
                                            )}
                                        >
                                            <Change item={item} />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )
                    )}
                </div>
            )}
            {rest.length > 0 && (
                // Under the changes, past the column of kinds.
                <div className="-mt-1 flex flex-wrap items-center gap-x-3 sm:ml-28">
                    <ShowMoreToggle
                        open={open}
                        onToggle={() => setOpen(!open)}
                        moreLabel={`Show ${rest.length} more`}
                    />
                    {!open && (
                        <span className="text-label-sm text-content-muted">
                            {tallyOf(rest)}
                        </span>
                    )}
                </div>
            )}
            <Prose text={note.outro} />
        </div>
    );
};

export default PatchNoteView;
