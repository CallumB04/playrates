import { useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import Button from "../../../components/ui/Button";
import Popup from "../../../components/ui/Popup";
import {
    isBrowsable,
    type Genre,
    type Platform,
    type PlatformSystem,
} from "@playrates/shared";
import { SearchInput } from "../../../components/ui/Input";
import Dropdown, { type DropdownOption } from "../../../components/ui/Dropdown";
import Field from "../../../components/ui/Field";
import { platformOptions, systemOptions } from "../../../lib/platformIcons";
import Toggle from "../../../components/ui/Toggle";
import type { LibraryQuery } from "../lib/useLibraryQuery";
import { consolesIn } from "../lib/consoles";

type SetQuery = (patch: Partial<LibraryQuery>) => void;

interface LibraryFiltersProps {
    query: LibraryQuery;
    setQuery: SetQuery;
    /** Local, so typing stays instant while the request is debounced. */
    searchDraft: string;
    onSearchDraft: (value: string) => void;
    platforms: Platform[];
    systems: PlatformSystem[];
    genres: Genre[];
    isSignedIn: boolean;
}

const SORT_OPTIONS = [
    { value: "logged", label: "Most logged" },
    { value: "rating", label: "Highest rated" },
    { value: "critic", label: "Critic score" },
    { value: "shortest", label: "Shortest to beat" },
    { value: "longest", label: "Longest to beat" },
    { value: "released", label: "Newest" },
    { value: "title", label: "A to Z" },
];

/** Beside the list it orders, or among the filters on a phone. */
export const LibrarySort = ({
    query,
    setQuery,
    id,
    className = "w-48 shrink-0",
}: {
    query: LibraryQuery;
    setQuery: SetQuery;
    id?: string;
    className?: string;
}) => (
    <Dropdown
        id={id}
        className={className}
        aria-label="Sort the library"
        options={SORT_OPTIONS}
        value={query.sort}
        onChange={(sort) => setQuery({ sort: sort as LibraryQuery["sort"] })}
    />
);

/** For members only: the server can't leave out logs it can't attribute. */
export const HideLogged = ({
    query,
    setQuery,
}: {
    query: LibraryQuery;
    setQuery: SetQuery;
}) => (
    <Toggle
        checked={query.excludeLogged}
        onChange={(excludeLogged) => setQuery({ excludeLogged })}
        label="Hide games I’ve logged"
    />
);

/** The search and the filters on one line; on a phone the filters are a
 *  sheet behind one button. */
const LibraryFilters = ({
    query,
    setQuery,
    searchDraft,
    onSearchDraft,
    platforms,
    systems,
    genres,
    isSignedIn,
}: LibraryFiltersProps) => {
    const [sheetOpen, setSheetOpen] = useState(false);

    const genreOptions: DropdownOption[] = [
        { value: "", label: "All" },
        ...genres.map((genre) => ({ value: genre.slug, label: genre.name })),
    ];

    const consoles = consolesIn(systems, query.platform);

    const selects = [
        {
            label: "Genre",
            ariaLabel: "Filter by genre",
            options: genreOptions,
            values: query.genre,
            onValuesChange: (genre: string[]) => setQuery({ genre }),
        },
        {
            label: "Platform",
            ariaLabel: "Filter by platform",
            options: platformOptions(
                platforms.filter((p) => isBrowsable(p.slug)),
                "All"
            ),
            value: query.platform,
            onChange: (platform: string) => setQuery({ platform }),
        },
        // Under its family, once one with more than one machine is chosen.
        ...(consoles.length > 0
            ? [
                  {
                      label: "Console",
                      ariaLabel: "Filter by console",
                      options: systemOptions(consoles, "All"),
                      values: query.system,
                      onValuesChange: (system: string[]) =>
                          setQuery({ system }),
                  },
              ]
            : []),
    ];

    const on =
        query.genre.length +
        query.system.length +
        Number(!!query.platform) +
        Number(query.sort !== "logged") +
        Number(query.excludeLogged && isSignedIn);

    return (
        <>
            <div className="flex gap-2 lg:gap-3">
                <div className="relative min-w-0 flex-1">
                    <Search
                        size={16}
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-content-secondary"
                    />
                    <SearchInput
                        value={searchDraft}
                        onChange={(e) => onSearchDraft(e.target.value)}
                        aria-label="Search the library"
                        placeholder="Search games"
                        className="pl-10.5!"
                    />
                </div>

                {selects.map(({ label, ariaLabel, ...select }) => (
                    <Dropdown
                        key={label}
                        {...select}
                        placeholder="All"
                        lead={label}
                        aria-label={ariaLabel}
                        className="w-52 max-lg:hidden"
                    />
                ))}

                <Button
                    variant="secondary"
                    aria-label={
                        on > 0 ? `Sort and filter, ${on} on` : "Sort and filter"
                    }
                    onClick={() => setSheetOpen(true)}
                    className="relative w-12 shrink-0 px-0! lg:hidden"
                >
                    <SlidersHorizontal size={17} aria-hidden />
                    {on > 0 && (
                        <span
                            aria-hidden
                            className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-action text-stamp font-semibold text-action-ink"
                        >
                            {on}
                        </span>
                    )}
                </Button>
            </div>

            {sheetOpen && (
                <Popup
                    onClose={() => setSheetOpen(false)}
                    titleId="library-filters-title"
                    width="w-full sm:max-w-md"
                    title="Sort and filter"
                    footer={
                        <Button
                            onClick={() => setSheetOpen(false)}
                            size="touch"
                            className="w-full"
                        >
                            Show results
                        </Button>
                    }
                >
                    <div className="flex flex-col gap-4">
                        <Field label="Sort by">
                            {({ id }) => (
                                <LibrarySort
                                    id={id}
                                    query={query}
                                    setQuery={setQuery}
                                    className="w-full"
                                />
                            )}
                        </Field>
                        {selects.map(({ label, ariaLabel, ...select }) => (
                            <Field key={label} label={label}>
                                {({ id }) => (
                                    <Dropdown
                                        id={id}
                                        aria-label={ariaLabel}
                                        {...select}
                                        placeholder="All"
                                    />
                                )}
                            </Field>
                        ))}
                        {isSignedIn && (
                            <HideLogged query={query} setQuery={setQuery} />
                        )}
                    </div>
                </Popup>
            )}
        </>
    );
};

export default LibraryFilters;
