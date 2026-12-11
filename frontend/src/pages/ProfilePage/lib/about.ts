import {
    CalendarDays,
    Clock,
    Cake,
    Link2,
    MapPin,
    Speech,
    UserRound,
} from "lucide-react";
import {
    SiDiscord,
    SiEpicgames,
    SiPlaystation,
    SiRiotgames,
    SiSteam,
    SiTiktok,
    SiTwitch,
    SiYoutube,
} from "@icons-pack/react-simple-icons";
import { SwitchMark, XboxMark } from "../../../lib/platformMarks";
import {
    AboutFieldsSchema,
    type AboutFact,
    type AboutField,
} from "@playrates/shared";
import type { IconComponent } from "../../../lib/icons";

export interface AboutRow {
    field: AboutField;
    label: string;
    icon: IconComponent;
    group: "about" | "socials";
    placeholder: string;
    type?: "url";
    /** Short enough to share a row with its neighbour where they're edited. */
    half?: true;
    /** A name to add someone by, not an address: its chip copies it, and
     *  this says what the name is ("username", "friend code"). */
    copy?: string;
    /** Left off the owner's card until it's filled in, so the card isn't a
     *  wall of empty chips. */
    quiet?: true;
}

/** The About fields as a profile shows them, in its order: who someone is,
 *  then where else to find them. */
export const ABOUT_ROWS: AboutRow[] = [
    {
        field: "firstName",
        label: "Name",
        icon: UserRound,
        group: "about",
        placeholder: "Your first name",
        half: true,
    },
    {
        field: "pronouns",
        label: "Pronouns",
        icon: Speech,
        group: "about",
        placeholder: "they/them, she/her, he/him",
        half: true,
    },
    {
        field: "location",
        label: "Location",
        icon: MapPin,
        group: "about",
        placeholder: "Town or city, country",
    },
    {
        field: "website",
        label: "Website",
        icon: Link2,
        group: "socials",
        placeholder: "https://yoursite.com",
        type: "url",
    },
    {
        field: "discord",
        label: "Discord",
        icon: SiDiscord,
        group: "socials",
        placeholder: "Your username, not display name",
        copy: "username",
    },
    {
        field: "steam",
        label: "Steam",
        icon: SiSteam,
        group: "socials",
        placeholder: "Profile address or custom name",
    },
    {
        field: "tiktok",
        label: "TikTok",
        icon: SiTiktok,
        group: "socials",
        placeholder: "@name or profile address",
        quiet: true,
    },
    {
        field: "youtube",
        label: "YouTube",
        icon: SiYoutube,
        group: "socials",
        placeholder: "@handle or channel address",
        quiet: true,
    },
    {
        field: "twitch",
        label: "Twitch",
        icon: SiTwitch,
        group: "socials",
        placeholder: "Channel name or address",
        quiet: true,
    },
    {
        field: "psn",
        label: "PlayStation",
        icon: SiPlaystation,
        group: "socials",
        placeholder: "PSN ID",
        half: true,
        copy: "ID",
        quiet: true,
    },
    {
        field: "xbox",
        label: "Xbox",
        icon: XboxMark,
        group: "socials",
        placeholder: "Gamertag",
        half: true,
        copy: "gamertag",
        quiet: true,
    },
    {
        field: "switchCode",
        label: "Switch",
        icon: SwitchMark,
        group: "socials",
        placeholder: "SW-1234-5678-9012",
        half: true,
        copy: "friend code",
        quiet: true,
    },
    {
        field: "riot",
        label: "Riot",
        icon: SiRiotgames,
        group: "socials",
        placeholder: "Name#TAG",
        half: true,
        copy: "ID",
        quiet: true,
    },
    {
        field: "epic",
        label: "Epic",
        icon: SiEpicgames,
        group: "socials",
        placeholder: "Display name",
        half: true,
        copy: "name",
        quiet: true,
    },
];

/** The About card's lines that aren't typed in: their labels, in order. */
export const ABOUT_FACT_ROWS: {
    fact: AboutFact;
    label: string;
    icon: IconComponent;
}[] = [
    { fact: "age", label: "Age", icon: Cake },
    { fact: "joined", label: "Joined", icon: CalendarDays },
    { fact: "lastSeen", label: "Last seen", icon: Clock },
];

const LONG_DATE = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});
const DAY_MONTH = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
});

/** "9 April 2019". */
export const joinedText = (iso: string): string =>
    LONG_DATE.format(new Date(iso));

/** When someone was last on, from the day the API gives (UTC): now, today,
 *  yesterday, else the day, with its year only when it isn't this one. */
export const lastSeenText = (
    day: string,
    online: boolean,
    today: string = new Date().toISOString().slice(0, 10)
): string => {
    if (online) return "Online now";
    if (day >= today) return "Today";
    const date = new Date(`${day}T00:00:00Z`);
    const yesterday = new Date(`${today}T00:00:00Z`);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    if (date.getTime() === yesterday.getTime()) return "Yesterday";
    return day.slice(0, 4) === today.slice(0, 4)
        ? DAY_MONTH.format(date)
        : LONG_DATE.format(date);
};

/** The latest birthday Edit profile takes: 13 years ago today. */
export const latestBirthDate = (today = new Date()): string => {
    const d = new Date(today);
    d.setUTCFullYear(d.getUTCFullYear() - 13);
    return d.toISOString().slice(0, 10);
};

/** What is wrong with a field as typed, by the rule the server holds it to.
 *  The first name is not an About field there, so its one rule is here. */
export const aboutError = (
    field: AboutField,
    value: string
): string | undefined => {
    if (field === "firstName") {
        return value.trim().length > 40 ? "40 characters at most" : undefined;
    }
    const checked = AboutFieldsSchema.shape[field].safeParse(value.trim());
    return checked.success ? undefined : checked.error.issues[0]?.message;
};

/** A web address as a link reads it: no scheme, no www, no trailing slash. */
export const linkLabel = (url: string): string =>
    url
        .replace(/^https?:\/\//i, "")
        .replace(/^www\./i, "")
        .replace(/\/$/, "");

/** A channel by its name, from its address: "@katplays", "ninja". */
export const channelLabel = (url: string): string =>
    /\/(@?[^/]+)$/.exec(url)?.[1] ?? url;

/** A Steam profile by its custom name, where it has one; a numbered one
 *  says nothing worth reading, so it is just "Steam". */
export const steamLabel = (url: string): string =>
    /\/id\/([^/]+)$/.exec(url)?.[1] ?? "Steam profile";

/** The list with one item moved to another place, the rest in order. */
export const moveItem = <T>(list: T[], from: number, to: number): T[] => {
    if (to < 0 || to >= list.length || from === to) return list;
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    return next;
};

const PODIUM = ["text-medal-gold", "text-medal-silver", "text-medal-bronze"];

/** A favourite's place as a colour: gold, silver and bronze for the top
 *  three, the rest left plain. Places count from 1. */
export const rankTone = (place: number): string =>
    PODIUM[place - 1] ?? "text-content-muted";

/** A phone shows a ranked row's podium only: three across, where five
 *  wrapped two onto a second row. */
export const podiumOnPhone = (place: number): string | undefined =>
    place > PODIUM.length ? "max-sm:hidden" : undefined;
