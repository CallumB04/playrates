import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import {
    igdbSized,
    MIN_ONBOARDING_GENRES,
    ONBOARDING_GENRE_LABELS,
    ONBOARDING_GENRES,
    type OnboardingGenre,
} from "@playrates/shared";
import { cn } from "../../../lib/cn";
import { Go, Split, Step, Title } from "../components/Step";
import { useJourney } from "../lib/journeyContext";
import { GENRES } from "../lib/pictures";
import { prefetchGames } from "../lib/useWelcomeGames";

const GenresStep = () => {
    const { genres, setGenres, next } = useJourney();
    const client = useQueryClient();
    const left = MIN_ONBOARDING_GENRES - genres.length;

    useEffect(() => {
        if (left > 0) return;
        // After a pause, as they may not be finished picking.
        const timer = setTimeout(
            () => void prefetchGames(client, "wishlist", genres),
            500
        );
        return () => clearTimeout(timer);
    }, [client, genres, left]);

    const toggle = (genre: OnboardingGenre) =>
        setGenres(
            genres.includes(genre)
                ? genres.filter((g) => g !== genre)
                : [...genres, genre]
        );

    const go = (
        <Go onClick={() => next()} disabled={left > 0}>
            {left <= 0
                ? "Continue"
                : left === MIN_ONBOARDING_GENRES
                  ? `Pick ${left}`
                  : `Pick ${left} more`}
        </Go>
    );
    return (
        <Step foot={go}>
            <Split
                action={go}
                side={
                    <Title className="pb-4" lead="Pick three or more.">
                        What do you like playing?
                    </Title>
                }
            >
                <ul className="grid h-full auto-rows-[118px] grid-cols-2 gap-3.5 overflow-y-auto [mask-image:linear-gradient(to_bottom,black_calc(100%-28px),transparent)] px-4 pt-1.5 pb-8 lg:auto-rows-[minmax(118px,1fr)] lg:grid-cols-3 lg:gap-6 lg:[mask-image:none] lg:pt-6 lg:pr-10 lg:pb-10 lg:pl-2">
                    {ONBOARDING_GENRES.map((genre, i) => {
                        const on = genres.includes(genre);
                        return (
                            <li
                                key={genre}
                                className="wlc-cover"
                                style={{ "--i": i } as React.CSSProperties}
                            >
                                <button
                                    type="button"
                                    aria-pressed={on}
                                    onClick={() => toggle(genre)}
                                    className={cn(
                                        "relative isolate flex size-full cursor-pointer items-end overflow-hidden rounded-lg p-3 text-left text-white transition-[box-shadow,transform] duration-150 active:scale-[0.98] lg:p-5",
                                        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand",
                                        on && "ring-3 ring-brand"
                                    )}
                                >
                                    <img
                                        src={igdbSized(GENRES[genre], "720p")}
                                        alt=""
                                        className="absolute inset-0 -z-10 size-full object-cover"
                                    />
                                    <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/30 to-transparent" />
                                    <span className="font-display text-name font-semibold lg:text-section">
                                        {ONBOARDING_GENRE_LABELS[genre]}
                                    </span>
                                    {on && (
                                        <span className="wlc-pop absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-brand text-content-on-solid lg:top-3 lg:right-3 lg:size-8">
                                            <Check
                                                size={16}
                                                strokeWidth={3}
                                                aria-hidden
                                            />
                                        </span>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </Split>
        </Step>
    );
};

export default GenresStep;
