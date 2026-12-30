import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import type { ProfileAccent } from "@playrates/shared";
import ArtBackdrop from "../../../components/game/ArtBackdrop";
import ProfilePicture from "../../../components/ProfilePicture";
import { cn } from "../../../lib/cn";
import { accentHue } from "../../../lib/profileAccent";
import { profilePath } from "../../../lib/profilePaths";
import CoverWall from "./CoverWall";

interface StageProps {
    username: string;
    year: number;
    isOwner: boolean;
    avatarUrl?: string | null;
    accent?: ProfileAccent;
    /** A game's art lighting the screen, on a slide about one game. */
    art?: string | null;
    /** Covers tiled behind a slide about many. */
    wall?: string[];
    /** Under the header: the story's progress. */
    progress?: ReactNode;
    /** Beside the slide, outside its column: the story's Back and Next. */
    sides?: ReactNode;
    /** One screen on a phone, whatever's in it: what can shrink does. */
    fits?: boolean;
    children: ReactNode;
}

/**
 * Wrapped's whole screen: the member's own covers or a game's art behind,
 * the owner and a way out at the top. Escape leaves for the profile, as the close does,
 * except from inside a dialog, which closes itself first.
 */
const Stage = ({
    username,
    year,
    isOwner,
    avatarUrl,
    accent,
    art,
    wall = [],
    progress,
    sides,
    fits = false,
    children,
}: StageProps) => {
    const navigate = useNavigate();
    const home = profilePath(username);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || event.defaultPrevented) return;
            const target = event.target as Element | null;
            if (target?.closest?.('[role="dialog"]')) return;
            navigate(home);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [navigate, home]);

    return (
        <div
            className={cn(
                "relative isolate flex flex-col overflow-hidden bg-surface sm:min-h-dvh",
                // Never so short that its buttons are cut off.
                fits ? "max-sm:h-dvh max-sm:min-h-[31rem]" : "max-sm:min-h-dvh"
            )}
            // The profile's colour, for the chart's busiest month.
            style={{ "--hue": accentHue(accent) } as CSSProperties}
        >
            <CoverWall covers={wall} />
            <ArtBackdrop url={art} fade="stage" />
            <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4 pt-[max(env(safe-area-inset-top),14px)] pb-[max(env(safe-area-inset-bottom),14px)] sm:px-8 sm:pt-6 sm:pb-6">
                <header className="flex items-center gap-3">
                    <ProfilePicture
                        variant="friendRow"
                        file={avatarUrl ?? ""}
                        username={username}
                        accent={accent}
                        link={false}
                    />
                    <h1 className="min-w-0 flex-1 truncate text-body-sm font-semibold text-content">
                        {isOwner ? "Your" : `${username}’s`} PlayRates Wrapped{" "}
                        {year}
                    </h1>
                    <Link
                        to={home}
                        aria-label="Close"
                        className="grid size-11 shrink-0 place-items-center rounded-sm text-content-secondary transition-colors hover:bg-surface-hover hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                    >
                        <X size={22} aria-hidden />
                    </Link>
                </header>
                {progress}
                {children}
            </div>
            {sides}
        </div>
    );
};

export default Stage;
