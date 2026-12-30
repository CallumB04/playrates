import {
    igdbSized,
    type OnboardingAim,
    type OnboardingGenre,
} from "@playrates/shared";

/* Pictures chosen by hand: each reads at a glance, says what it's for, and
   has nothing in it a 13-year-old shouldn't see. */

const of = (id: string) =>
    `https://images.igdb.com/igdb/image/upload/t_1080p/${id}.jpg`;

export interface Picture {
    url: string;
    /** What to keep in view as it's cropped. Whole class names. */
    at?: string;
}

const HORIZON = of("ar1cwx");
const BANANZA = of("ar3p7p");

export const QUESTION: Record<Exclude<OnboardingAim, "around">, Picture[]> = {
    // Mario Kart World
    played: [{ url: of("scz96h"), at: "object-[50%_62%] lg:object-[52%_50%]" }],
    // Breath of the Wild
    backlog: [
        { url: of("ar3p2e"), at: "object-[50%_62%] lg:object-[36%_50%]" },
    ],
    // One fading into the next, which is what finding something new is.
    new: [{ url: HORIZON }, { url: of("ar79n") }, { url: BANANZA }],
};

export const GENRES: Record<OnboardingGenre, string> = {
    adventure: of("ar3p2e"), // Breath of the Wild
    shooter: of("sc105br"), // Fortnite
    rpg: of("wry9gktn3ruwpef8byfj"), // Kingdom Hearts III
    platformer: of("hj3spi7odlvp4pfvnwtv"), // Super Mario Odyssey
    racing: of("xdzg7620kqx6i4zkm4tp"), // Mario Kart 8 Deluxe
    sports: of("scxzts"), // EA Sports FC 26
    cosy: of("sc836y"), // Animal Crossing: New Horizons
    horror: of("ar759"), // Little Nightmares
    puzzle: of("rvrge8js7xnhr4z1vrbk"), // Portal 2
    strategy: of("ar66f"), // Civilization VI
    fighting: of("notn8ahnbkglatmokc86"), // Super Smash Bros. Ultimate
    sandbox: of("sc8d32"), // Minecraft
};

const MARIO = of("hj3spi7odlvp4pfvnwtv");
const SPIDER_MAN = of("vfmpwxgrk6lubydwm4it");

const LOG = { title: "Log your games", to: "/library", art: SPIDER_MAN };
const COMMUNITY = {
    title: "Meet the community",
    to: "/community",
    art: of("sc87lo"), // Sea of Thieves
};
/** The profile, with the pop-up to choose them already up. */
export const CHOOSE_FAVOURITES = "/me?edit=favourites#favourites";
const FAVOURITES = {
    title: "Add your favourites",
    to: CHOOSE_FAVOURITES,
    art: MARIO,
};

/** What to do next, after each answer: the things it didn't cover. */
export const NEXT: Record<
    OnboardingAim,
    { title: string; to: string; art: string }[]
> = {
    played: [
        { title: "Find your next game", to: "/library", art: HORIZON },
        COMMUNITY,
        FAVOURITES,
    ],
    backlog: [LOG, COMMUNITY, FAVOURITES],
    new: [
        LOG,
        COMMUNITY,
        { title: "See what’s out soon", to: "/games/upcoming", art: BANANZA },
    ],
    around: [
        LOG,
        COMMUNITY,
        { title: "Find new games", to: "/library", art: HORIZON },
    ],
};

/** Fetched ahead, so the next step opens with its pictures in place. */
export const preload = (
    urls: (string | null | undefined)[],
    size: Parameters<typeof igdbSized>[1] = "720p"
): void =>
    urls.forEach((url) => {
        if (url) new Image().src = igdbSized(url, size);
    });
