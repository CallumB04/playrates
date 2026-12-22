import { Link, useNavigate } from "react-router-dom";
import Dropdown from "../../ui/Dropdown";
import type { Chapter } from "./chapters";
import { splitReleaseTitle } from "./releaseTitle";

/** As many as sit in a row beside the title. */
const IN_A_ROW = 4;

const hashOf = (chapter: Chapter) => `#message-${chapter.major.id}`;

const namesOf = ({ major }: Chapter) =>
    major.patchNote
        ? splitReleaseTitle(major.patchNote.title)
        : { version: null, name: null };

/** The big releases to jump to: all of them while there are a few, then the
 *  newest three with the rest in a menu, however many there come to be. */
const ReleaseJump = ({ chapters }: { chapters: Chapter[] }) => {
    const navigate = useNavigate();
    if (chapters.length < 2) return null;

    const fits = chapters.length <= IN_A_ROW;
    const row = fits ? chapters : chapters.slice(0, IN_A_ROW - 1);
    const older = chapters.slice(row.length);
    return (
        <nav aria-label="Releases" className="flex items-center gap-6">
            {row.map((chapter) => {
                const { version, name } = namesOf(chapter);
                return (
                    <Link
                        key={chapter.major.id}
                        to={{ hash: hashOf(chapter) }}
                        className="inline-flex min-h-11 items-center rounded-xs font-display text-base font-semibold text-content-secondary tabular-nums hover:text-content focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                    >
                        {version ?? name}
                    </Link>
                );
            })}
            {older.length > 0 && (
                <Dropdown
                    aria-label="Older versions"
                    placeholder="Older"
                    options={older.map((chapter) => {
                        const { version, name } = namesOf(chapter);
                        return {
                            value: hashOf(chapter),
                            label: [version, name].filter(Boolean).join(" "),
                        };
                    })}
                    searchable={older.length > 12}
                    onChange={(hash) => void navigate({ hash })}
                    className="w-28"
                    menuClassName="w-64"
                />
            )}
        </nav>
    );
};

export default ReleaseJump;
