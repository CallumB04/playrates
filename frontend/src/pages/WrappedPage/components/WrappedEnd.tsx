import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Share2 } from "lucide-react";
import { wrappedPath, type Wrapped } from "@playrates/shared";
import { wrappedImageUrl } from "../../../api/endpoints/wrapped";
import { useAuth } from "../../../contexts/AuthContext";
import { useAccountForm } from "../../../contexts/AccountFormContext";
import Button from "../../../components/ui/Button";
import { buttonClass } from "../../../components/ui/buttonClass";
import { cardClass } from "../../../components/ui/cardClass";
import { formatCount, formatCountOf } from "../../../lib/format";
import { profilePath } from "../../../lib/profilePaths";
import { wholeHours } from "../lib/slides";

interface WrappedEndProps {
    wrapped: Wrapped;
    isOwner: boolean;
    /** Only a public profile's year is drawn as a picture. */
    isPublic: boolean;
    onShare: () => void;
}

/** The year in four lines, where there's no picture to show it. */
const Summary = ({ wrapped: w }: { wrapped: Wrapped }) => (
    <dl
        className={cardClass(
            "grid w-full max-w-sm grid-cols-2 gap-x-4 gap-y-5 bg-surface-raised/80 backdrop-blur-sm"
        )}
    >
        {[
            { label: "Games", value: formatCount(w.gamesLogged) },
            {
                label: "Hours",
                value:
                    w.hoursPlayed > 0
                        ? formatCount(wholeHours(w.hoursPlayed))
                        : "–",
            },
            { label: "Top genre", value: w.topGenre?.name ?? "–" },
            { label: "Played most on", value: w.topPlatform?.name ?? "–" },
        ].map(({ label, value }) => (
            <div key={label} className="min-w-0">
                <dt className="text-label text-content-muted">{label}</dt>
                <dd className="mt-1 font-display text-figure-lg [overflow-wrap:anywhere] text-content">
                    {value}
                </dd>
            </div>
        ))}
    </dl>
);

/** The last slide: the year as a picture to post, and where to go next. */
const WrappedEnd = ({
    wrapped: w,
    isOwner,
    isPublic,
    onShare,
}: WrappedEndProps) => {
    const { user } = useAuth();
    const { openSignup } = useAccountForm();
    const [broken, setBroken] = useState(false);
    const whose = isOwner ? "your" : `${w.username}’s`;

    return (
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
            {isPublic && !broken ? (
                <img
                    src={wrappedImageUrl(w, "story")}
                    alt={`${isOwner ? "Your" : `${w.username}’s`} PlayRates Wrapped ${w.year}: ${formatCountOf(w.gamesLogged, "game")}`}
                    decoding="async"
                    onError={() => setBroken(true)}
                    className="aspect-9/16 h-[min(52dvh,520px)] w-auto self-center rounded-lg bg-surface-sunken shadow-lifted ring-1 ring-content/10 sm:self-auto"
                />
            ) : (
                <Summary wrapped={w} />
            )}
            <div className="flex flex-col gap-4">
                <h2 className="font-display text-title text-content">
                    That was {whose} {w.year}
                </h2>
                <div className="flex flex-col gap-2.5 sm:items-start">
                    <Button
                        size="touch"
                        onClick={onShare}
                        className="w-full sm:w-auto"
                    >
                        <Share2 size={16} aria-hidden />
                        Share
                    </Button>
                    {!isOwner &&
                        (user ? (
                            <Link
                                to={wrappedPath(user.username, w.year)}
                                className={buttonClass(
                                    "secondary",
                                    "w-full sm:w-auto",
                                    "touch"
                                )}
                            >
                                See your own {w.year}
                                <ArrowRight size={16} aria-hidden />
                            </Link>
                        ) : (
                            <Button
                                variant="secondary"
                                size="touch"
                                onClick={openSignup}
                                className="w-full sm:w-auto"
                            >
                                Sign up to make yours
                                <ArrowRight size={16} aria-hidden />
                            </Button>
                        ))}
                    <Link
                        to={profilePath(w.username)}
                        className={buttonClass(
                            "ghost",
                            "w-full sm:w-auto",
                            "touch"
                        )}
                    >
                        {isOwner
                            ? "Back to your profile"
                            : `See ${w.username}’s profile`}
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default WrappedEnd;
