import { useScrollToHash } from "../../../hooks/useScrollToHash";
import { Link } from "react-router-dom";
import ProfilePicture from "../../../components/ProfilePicture";
import { useBlockedIds, useGameFans } from "../../../hooks/queries/useFriends";
import { formatRating } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";

/** Who rated it 8 or more, as faces to follow through to. Nothing until
 *  someone has: most games have no ratings yet. */
const GameFans = ({ gameId }: { gameId: number }) => {
    const { data } = useGameFans(gameId);
    useScrollToHash();
    const blocked = useBlockedIds(!!data?.length);
    const fans = blocked && data?.filter(({ user }) => !blocked.has(user.id));
    if (!fans || fans.length === 0) return null;

    return (
        <section id="fans" className="scroll-mt-24">
            <div className="mb-3 border-b border-subtle pb-2.5">
                <h2 className="font-display text-section text-content">
                    Rated highly by
                </h2>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-3">
                {fans.map(({ user, rating }) => (
                    <li key={user.id}>
                        <Link
                            to={profilePath(user.username)}
                            className="flex min-h-11 items-center gap-3 rounded-sm py-1 pr-2 lift hover:bg-surface-hover"
                        >
                            <ProfilePicture
                                variant="friendRowLarge"
                                username={user.username}
                                file={user.avatarUrl ?? ""}
                                accent={user.accent}
                                link={false}
                            />
                            <span className="flex flex-col">
                                <span className="font-display text-name text-content">
                                    {user.username}
                                </span>
                                <span className="font-mono text-body-sm text-brand-text">
                                    {formatRating(rating)}
                                    <span className="text-content-muted">
                                        /10
                                    </span>
                                </span>
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default GameFans;
