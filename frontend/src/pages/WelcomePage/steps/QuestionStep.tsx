import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { igdbSized, ONBOARDING_GENRES } from "@playrates/shared";
import { cn } from "../../../lib/cn";
import { Step, Title } from "../components/Step";
import { useJourney } from "../lib/journeyContext";
import { GENRES, preload, QUESTION } from "../lib/pictures";
import { prefetchGames } from "../lib/useWelcomeGames";

const WAYS = [
    { aim: "played", title: "Log games I’ve played" },
    { aim: "backlog", title: "Sort out my backlog" },
    { aim: "new", title: "Find something new" },
] as const;

/** Beneath the last card's own arrival. */
const last = { "--i": WAYS.length + 1 } as React.CSSProperties;

/** The one question. A tap answers it and moves on. */
const QuestionStep = () => {
    const { aim, answer } = useJourney();
    const client = useQueryClient();

    // Whichever way they go, its first screen is already here.
    useEffect(() => {
        const timer = setTimeout(() => {
            void prefetchGames(client, "played");
            void prefetchGames(client, "backlog");
            preload(ONBOARDING_GENRES.map((genre) => GENRES[genre]));
        }, 1200);
        return () => clearTimeout(timer);
    }, [client]);

    return (
        <Step>
            <div className="flex min-h-0 flex-1 flex-col px-4 pb-[max(--spacing(3),env(safe-area-inset-bottom))] lg:px-10 lg:pb-7">
                <Title className="wlc-rise pt-2 pb-5 lg:pt-3 lg:pb-8 lg:text-center">
                    What brings you here?
                </Title>
                <div className="grid min-h-0 flex-1 grid-rows-3 gap-3.5 lg:mx-auto lg:w-full lg:max-w-[1240px] lg:grid-cols-3 lg:grid-rows-1 lg:gap-6">
                    {WAYS.map((way, i) => (
                        <button
                            key={way.aim}
                            type="button"
                            onClick={() => answer(way.aim)}
                            aria-pressed={aim === way.aim}
                            style={{ "--i": i + 1 } as React.CSSProperties}
                            className={cn(
                                "group wlc-card relative isolate flex min-h-0 cursor-pointer flex-col justify-end overflow-hidden rounded-xl p-5 text-left text-white shadow-plate transition-transform duration-200 hover:-translate-y-1 active:scale-[0.985] lg:p-7",
                                "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-brand",
                                aim === way.aim &&
                                    "ring-3 ring-brand ring-offset-3 ring-offset-surface"
                            )}
                        >
                            {QUESTION[way.aim].map(({ url, at }, n) => (
                                <img
                                    key={url}
                                    src={igdbSized(url, "1080p")}
                                    alt=""
                                    fetchPriority={n === 0 ? "high" : "low"}
                                    className={cn(
                                        "absolute inset-0 -z-10 size-full object-cover",
                                        n > 0 && "wlc-turn",
                                        at
                                    )}
                                />
                            ))}
                            <span className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/35 via-45% to-transparent to-75%" />
                            <span className="font-display text-section leading-tight font-semibold lg:text-[1.75rem]">
                                {way.title}
                            </span>
                        </button>
                    ))}
                </div>
                <button
                    type="button"
                    onClick={() => answer("around")}
                    style={last}
                    className="wlc-rise mx-auto mt-2 flex min-h-12 cursor-pointer items-center gap-2 rounded-sm px-4 text-body text-content-secondary hover:text-content focus-visible:outline-2 focus-visible:outline-brand lg:mt-4"
                >
                    Just looking around <ArrowRight size={16} aria-hidden />
                </button>
            </div>
        </Step>
    );
};

export default QuestionStep;
