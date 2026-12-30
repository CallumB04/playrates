import { useEffect, useId, useRef, useState } from "react";
import { popoverClass } from "../ui/popover";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { queryKeys, searchProfiles } from "../../api";
import { useGameTypeahead } from "../../hooks/queries/useGames";
import { useAuth } from "../../contexts/AuthContext";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import GameCover from "../game/GameCover";
import LoadingSpinner from "../LoadingSpinner";
import ProfilePicture from "../ProfilePicture";
import { useActiveOption } from "../../hooks/useActiveOption";
import { exactFirst } from "../../lib/exactFirst";
import { releaseYear } from "../../lib/format";
import { cn } from "../../lib/cn";
import { useDismiss } from "../../hooks/useDismiss";
import { useMenuTheme } from "../../hooks/useMenuTheme";

/** Three per section: enough to recognise a hit, short enough to scan. */
const PER_SECTION = 3;

interface Row {
    key: string;
    to: string;
    render: () => React.ReactNode;
}

interface GlobalSearchProps {
    /** `bar` is the masthead field, shown from `xl`. `overlay` is the phone's
     *  full-screen search: already open, results in a plain column. */
    variant?: "bar" | "overlay";
    /** Overlay only: dismiss after navigating or on Escape. */
    onClose?: () => void;
}

/**
 * Search games and people. Two sections rather than one ranked list, so
 * neither kind gets buried under the other.
 */
const GlobalSearch = ({ variant = "bar", onClose }: GlobalSearchProps) => {
    const navigate = useNavigate();
    const isOverlay = variant === "overlay";
    const [term, setTerm] = useState("");
    const menuTheme = useMenuTheme();
    const [open, setOpen] = useState(isOverlay);
    const listId = useId();

    const wrapRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const debounced = useDebouncedValue(term.trim(), 250);
    const hasTerm = debounced.length >= 2;

    /* The game typeahead can reach IGDB, so it stays behind a session and the
       library search stands in for it signed out. People are a local lookup of
       already-public pages, so they are offered to everyone. */
    const { user } = useAuth();

    const games = useGameTypeahead(debounced, PER_SECTION, hasTerm && !!user);

    const { data: people, isFetching: peopleFetching } = useQuery({
        queryKey: queryKeys.profiles.search(debounced),
        queryFn: ({ signal }) => searchProfiles(debounced, signal),
        enabled: hasTerm,
        staleTime: 30_000,
    });

    useEffect(() => {
        if (isOverlay) inputRef.current?.focus();
    }, [isOverlay]);

    /* "/" focuses the field, as the chip in it advertises. */
    useEffect(() => {
        if (isOverlay) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
            const target = event.target as HTMLElement | null;
            const tag = target?.tagName;
            if (
                tag === "INPUT" ||
                tag === "TEXTAREA" ||
                target?.isContentEditable
            ) {
                return;
            }
            event.preventDefault();
            inputRef.current?.focus();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOverlay]);

    // The overlay covers the screen, so there is no outside to press on.
    useDismiss([wrapRef], () => setOpen(false), {
        enabled: open && !isOverlay,
    });

    /* The previous term's results stay on screen while the new request is out,
       so "nothing found" has to wait for the request, not an empty list. */
    const searching = games.isFetching || peopleFetching;
    // The rows on screen are for an older term until the searches catch up.
    const settled =
        debounced === term.trim() && games.answered && !peopleFetching;

    const gameRows = exactFirst(games.games, debounced).slice(0, PER_SECTION);
    const peopleRows = (people?.data ?? []).slice(0, PER_SECTION);
    const libraryTo = `/library?q=${encodeURIComponent(debounced)}`;

    const gameOptions: Row[] = gameRows.map((game) => ({
        key: `game-${game.id}`,
        to: `/game/${game.id}`,
        render: () => (
            <>
                <GameCover
                    sizes="24px"
                    coverUrl={game.coverUrl}
                    title={game.title}
                    className="aspect-3/4 w-6 shrink-0 overflow-hidden rounded-xs"
                />
                <span className="min-w-0 flex-1 truncate">{game.title}</span>
                <span className="shrink-0 font-mono text-label-sm text-content-muted">
                    {releaseYear(game.releaseDate)}
                </span>
            </>
        ),
    }));
    const peopleOptions: Row[] = peopleRows.map((profile) => ({
        key: `user-${profile.id}`,
        to: `/user/${profile.username}`,
        render: () => (
            <>
                <ProfilePicture
                    variant="nav"
                    username={profile.username}
                    file={profile.avatarUrl ?? ""}
                    accent={profile.accent}
                    link={false}
                />
                <span className="min-w-0 flex-1 truncate">
                    {profile.username}
                </span>
            </>
        ),
    }));
    /* Signed out it's always offered: the game typeahead is the one thing a
       signed-out visitor can't have, so the library is the way through. */
    const showLibrary = !user || gameOptions.length + peopleOptions.length > 0;
    const libraryOption: Row = {
        key: "library",
        to: libraryTo,
        render: () => (
            <span className="text-label text-brand-text">
                {user
                    ? `See all games matching “${debounced}”`
                    : `Search the library for “${debounced}”`}
            </span>
        ),
    };
    const sections = [
        { title: "Games", rows: gameOptions },
        { title: "People", rows: peopleOptions },
        ...(showLibrary ? [{ title: null, rows: [libraryOption] }] : []),
    ];
    const rows = sections.flatMap((section) => section.rows);
    const [active, setActive] = useActiveOption(
        rows.map((row) => row.key).join(),
        rows.length
    );

    const go = (to: string) => {
        if (!isOverlay) setOpen(false);
        setTerm("");
        navigate(to);
        onClose?.();
    };
    const searchLibrary = () =>
        go(`/library?q=${encodeURIComponent(term.trim())}`);

    const showList = (open || isOverlay) && hasTerm;
    const optionId = (key: string) => `${listId}-${key}`;

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === "Escape") {
            if (isOverlay) return onClose?.();
            return setOpen(false);
        }
        if (event.key === "Enter") {
            event.preventDefault();
            if (!term.trim()) return;
            // Never a row from the last search for what's been typed since:
            // the typed words go to the library instead.
            const row = showList && settled ? rows[active] : undefined;
            return row ? go(row.to) : searchLibrary();
        }
        if (!showList || rows.length === 0) {
            if (event.key === "ArrowDown") setOpen(true);
            return;
        }
        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                return setActive((i) => Math.min(rows.length - 1, i + 1));
            case "ArrowUp":
                event.preventDefault();
                return setActive((i) => Math.max(0, i - 1));
        }
    };

    const field = (
        <form
            role="search"
            onSubmit={(event) => {
                event.preventDefault();
                if (term.trim()) searchLibrary();
            }}
            className={cn(
                "flex items-center gap-2.5 rounded-sm border border-subtle bg-surface-raised lift focus-within:border-brand focus-within:shadow-glow hover:border-strong",
                isOverlay ? "px-3.5 py-3" : "px-3 py-2"
            )}
        >
            <Search
                size={isOverlay ? 16 : 13}
                aria-hidden
                className="shrink-0 text-content-muted"
            />
            <input
                ref={inputRef}
                value={term}
                onChange={(e) => {
                    setTerm(e.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={onKeyDown}
                role="combobox"
                aria-expanded={showList && rows.length > 0}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={
                    showList && rows[active]
                        ? optionId(rows[active].key)
                        : undefined
                }
                autoComplete="off"
                aria-label="Search games and people"
                placeholder={
                    isOverlay ? "Games and people" : "Search games and people"
                }
                className="min-w-0 flex-1 bg-transparent text-body-sm text-content placeholder:text-content-muted focus:outline-none"
            />
            {searching ? (
                <LoadingSpinner
                    size={isOverlay ? "sm" : "xs"}
                    label={null}
                    className="text-content-muted"
                />
            ) : (
                !isOverlay && (
                    <kbd className="rounded-xs border border-subtle px-1.5 font-mono text-stamp text-content-muted">
                        /
                    </kbd>
                )
            )}
        </form>
    );

    const status =
        searching && rows.length === (showLibrary ? 1 : 0) ? (
            <p className="flex items-center gap-2 px-2.5 py-3 text-body-sm text-content-muted">
                <LoadingSpinner size="xs" label={null} />
                Searching…
            </p>
        ) : (
            rows.length === 0 && (
                <p className="px-2.5 py-3 text-body-sm text-content-muted">
                    Nothing found for “{debounced}”.
                </p>
            )
        );

    let index = 0;
    const results = (
        <>
            {rows.length > 0 && (
                <ul id={listId} role="listbox" aria-label="Search results">
                    {sections.map((section) => {
                        if (section.rows.length === 0) return null;
                        const titleId = `${listId}-${section.title ?? "more"}`;
                        return (
                            <li
                                key={section.title ?? "more"}
                                role="presentation"
                                className={cn(
                                    !section.title &&
                                        index > 0 &&
                                        "mt-1 border-t border-subtle pt-1"
                                )}
                            >
                                <ul
                                    role="group"
                                    aria-labelledby={
                                        section.title ? titleId : undefined
                                    }
                                    aria-label={
                                        section.title ? undefined : "More"
                                    }
                                >
                                    {/* As APG's grouped listbox names its
                                        groups. */}
                                    {section.title && (
                                        <li
                                            id={titleId}
                                            role="presentation"
                                            className="px-2.5 pt-2 pb-1 text-label text-content-muted"
                                        >
                                            {section.title}
                                        </li>
                                    )}
                                    {section.rows.map((row) => {
                                        const i = index++;
                                        return (
                                            <li
                                                key={row.key}
                                                id={optionId(row.key)}
                                                role="option"
                                                aria-selected={i === active}
                                                // Focus stays in the field.
                                                onMouseDown={(event) =>
                                                    event.preventDefault()
                                                }
                                                onClick={() => go(row.to)}
                                                // Moving, not entering: a
                                                // list redrawn under a
                                                // resting pointer mustn't
                                                // take the highlight.
                                                onPointerMove={() =>
                                                    i !== active && setActive(i)
                                                }
                                                className={cn(
                                                    "flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-body-sm transition-colors sm:min-h-0",
                                                    i === active
                                                        ? "bg-surface-hover text-content"
                                                        : "text-content-secondary"
                                                )}
                                            >
                                                {row.render()}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </li>
                        );
                    })}
                </ul>
            )}
            {status}
        </>
    );

    if (isOverlay) {
        return (
            <div ref={wrapRef} className="flex min-h-0 flex-1 flex-col gap-3">
                {field}
                {hasTerm ? (
                    <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
                        {results}
                    </div>
                ) : (
                    <p className="px-2.5 py-3 text-body-sm text-content-muted">
                        Type at least two characters to search the catalogue.
                    </p>
                )}
            </div>
        );
    }

    return (
        <div ref={wrapRef} className="relative hidden xl:block xl:w-72">
            {field}

            {showList && (
                <div
                    className={popoverClass(
                        cn(
                            "absolute top-[calc(100%+0.4rem)] right-0 left-0 z-40 max-h-96 overflow-y-auto p-1",
                            menuTheme
                        )
                    )}
                >
                    {results}
                </div>
            )}
        </div>
    );
};

export default GlobalSearch;
