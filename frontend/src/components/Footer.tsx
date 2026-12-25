import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { SiGithub } from "@icons-pack/react-simple-icons";
import {
    BRAND_MOTTO,
    BRAND_NAME,
    DISCORD_INVITE_URL,
    TIKTOK_URL,
} from "../constants/brand";
import { cn } from "../lib/cn";
import Wordmark from "./ui/Wordmark";
import { useAuth } from "../contexts/AuthContext";
import { openFeedback } from "../lib/feedbackBox";

type FooterLink = { label: string } & (
    { to: string; href?: never } | { href: string; to?: never }
);

const COLUMNS: { heading: string; links: FooterLink[] }[] = [
    {
        heading: "Explore",
        links: [
            { to: "/library", label: "Library" },
            { to: "/community", label: "Community" },
            { to: "/events", label: "Events" },
            { to: "/games/upcoming", label: "Upcoming games" },
            {
                to: `/games/best/${new Date().getFullYear()}`,
                label: `Best of ${new Date().getFullYear()}`,
            },
        ],
    },
    {
        heading: "Info",
        links: [
            { to: "/contact", label: "Contact" },
            { to: "/privacy", label: "Privacy" },
            { to: "/terms", label: "Terms" },
        ],
    },
    {
        heading: "Socials",
        links: [
            { href: DISCORD_INVITE_URL, label: "Discord" },
            { href: TIKTOK_URL, label: "TikTok" },
        ],
    },
];

// 36px a line on a phone: at 44 the links took a screen of their own.
const LINK =
    "inline-flex min-h-9 items-center text-body-sm text-content-secondary lift hover:text-content sm:min-h-8";

const SMALL_LINK =
    "inline-flex min-h-11 items-center gap-1.5 text-label text-content-muted lift hover:text-content sm:min-h-0";

/** For someone signed in, under Contact. It looks like its neighbours but
 *  opens a box, so it's a button. */
const FeedbackLink = () => {
    const { user } = useAuth();
    if (!user) return null;
    return (
        <li>
            <button
                type="button"
                className={cn(LINK, "cursor-pointer")}
                onClick={openFeedback}
            >
                Send feedback
            </button>
        </li>
    );
};

const Footer = () => (
    <footer className="mt-12 border-t border-subtle bg-surface-sunken">
        <div className="mx-auto w-full max-w-[1240px] px-5 pt-8 pb-6 sm:px-8 sm:pt-10 lg:px-12">
            <div className="grid gap-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-16">
                <div>
                    <Link
                        to="/"
                        className="inline-flex min-h-11 items-center text-content lift hover:opacity-90"
                    >
                        <Wordmark className="h-9" />
                    </Link>
                    <p className="max-w-[32ch] text-body-sm text-content-secondary sm:mt-2 sm:text-body">
                        {BRAND_MOTTO}
                    </p>
                </div>

                <nav
                    aria-label="Footer"
                    // Two to a row on a phone, where three would crowd.
                    className="grid grid-cols-2 gap-x-8 gap-y-5 max-sm:*:first:row-span-2 sm:grid-cols-3 sm:gap-x-16"
                >
                    {COLUMNS.map((column) => (
                        <div key={column.heading}>
                            <h2 className="text-body-sm font-semibold text-content">
                                {column.heading}
                            </h2>
                            <ul className="mt-2 flex flex-col">
                                {column.links.map((link) => (
                                    <Fragment key={link.to ?? link.href}>
                                        <li>
                                            {link.to ? (
                                                <Link
                                                    to={link.to}
                                                    className={LINK}
                                                >
                                                    {link.label}
                                                </Link>
                                            ) : (
                                                <a
                                                    href={link.href}
                                                    target="_blank"
                                                    rel="noreferrer noopener"
                                                    className={cn(
                                                        LINK,
                                                        "gap-1.5"
                                                    )}
                                                >
                                                    {link.label}
                                                    <ArrowUpRight
                                                        size={13}
                                                        aria-hidden
                                                    />
                                                </a>
                                            )}
                                        </li>
                                        {link.to === "/contact" && (
                                            <FeedbackLink />
                                        )}
                                    </Fragment>
                                ))}
                            </ul>
                        </div>
                    ))}
                </nav>
            </div>

            <div className="mt-6 flex flex-col gap-2 border-t border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <p className="flex flex-wrap items-center gap-x-2 text-label text-content-muted">
                    <span>
                        © {new Date().getFullYear()} {BRAND_NAME}
                    </span>
                    <span aria-hidden>·</span>
                    {/* IGDB asks for a credit people can see, in a place that
                        doesn't move, and its data is on every page. */}
                    <a
                        href="https://www.igdb.com"
                        target="_blank"
                        rel="noreferrer noopener"
                        className={SMALL_LINK}
                    >
                        Game data from IGDB
                        <ArrowUpRight size={13} aria-hidden />
                    </a>
                </p>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <a
                        href="https://github.com/CallumB04"
                        target="_blank"
                        rel="noreferrer noopener"
                        className={SMALL_LINK}
                    >
                        <SiGithub size={14} aria-hidden />
                        Built by Callum Burgoyne
                    </a>
                    <button
                        type="button"
                        onClick={() =>
                            window.scrollTo({ top: 0, behavior: "smooth" })
                        }
                        aria-label="Back to top"
                        title="Back to top"
                        className={cn(
                            "relative grid size-9 cursor-pointer place-items-center rounded-full border border-subtle bg-surface-raised text-content-secondary lift hover:border-strong hover:text-content",
                            "before:absolute before:-inset-1 before:content-['']"
                        )}
                    >
                        <ArrowUp size={15} aria-hidden />
                    </button>
                </div>
            </div>
        </div>
    </footer>
);

export default Footer;
