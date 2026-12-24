import { useState } from "react";
import { ListFilter, Search } from "lucide-react";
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

interface LibraryFiltersProps {
    query: LibraryQuery;
    setQuery: (patch: Partial<LibraryQuery>) => void;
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
            label: "Platform",
            ariaLabel: "Filter by platform",
            options: platformOptions(
                platforms.filter((p) => isBrowsable(p.slug)),
                "All"
            ),
            value: query.platform,
            onChange: (platform: string) => setQuery({ platform }),
            // Four to a line at lg only if each gives a little.
            width: consoles.length > 0 ? "w-52" : "w-60",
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
                      width: "w-52",
                  },
              ]
            : []),
        {
            label: "Genre",
            ariaLabel: "Filter by genre",
            options: genreOptions,
            values: query.genre,
            onValuesChange: (genre: string[]) => setQuery({ genre }),
            width: consoles.length > 0 ? "w-52" : "w-56",
        },
        {
            label: "Sort by",
            ariaLabel: "Sort the library",
            options: SORT_OPTIONS,
            value: query.sort,
            onChange: (sort: string) =>
                setQuery({ sort: sort as LibraryQuery["sort"] }),
            width: "w-48",
        },
    ];

    // In the bar, each says what it is inside itself; in the sheet, above.
    // Sized for the common names and every sort; the longest platforms and
    // genres are cut short, and read in full in the menu.
    const inBar = selects.map(({ label, ariaLabel, width, ...select }) => (
        <Dropdown
            key={label}
            {...select}
            placeholder="All"
            lead={label}
            aria-label={ariaLabel}
            className={width}
        />
    ));
    const inSheet = selects.map(
        ({ label, options, value, onChange, values, onValuesChange }) => (
            <Field key={label} label={label}>
                {({ id }) => (
                    <Dropdown
                        id={id}
                        options={options}
                        value={value}
                        onChange={onChange}
                        values={values}
                        onValuesChange={onValuesChange}
                        placeholder="All"
                    />
                )}
            </Field>
        )
    );

    const toggles = (
        <>
            <Toggle
                checked={query.excludeLogged}
                onChange={(excludeLogged) => setQuery({ excludeLogged })}
                label="Hide games I’ve logged"
                // The server can only exclude logs it can attribute.
                disabled={!isSignedIn}
            />
        </>
    );

    return (
        <>
            {/* A card once it holds the selects too; below that, two controls
                on the page itself. */}
            <div className="flex flex-col gap-3.5 lg:rounded-lg lg:border lg:border-subtle lg:bg-surface-raised lg:p-4 lg:shadow-plate">
                {/* Wraps, so a fourth select (a family's consoles) puts the
                    search on a line of its own rather than crushing it. */}
                <div className="flex flex-col gap-2 sm:flex-row lg:flex-wrap lg:items-center lg:gap-3">
                    <div className="relative sm:flex-1 lg:min-w-64">
                        <Search
                            size={14}
                            aria-hidden
                            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-content-secondary"
                        />
                        <SearchInput
                            value={searchDraft}
                            onChange={(e) => onSearchDraft(e.target.value)}
                            aria-label="Search the library"
                            placeholder="Search titles"
                        />
                    </div>

                    {/* Below lg the selects and toggles move into a sheet, so
                        the filter plate doesn't own the whole first screen. */}
                    <div className="hidden gap-3 lg:flex">{inBar}</div>

                    <Button
                        variant="secondary"
                        onClick={() => setSheetOpen(true)}
                        className="w-full sm:w-auto lg:hidden"
                    >
                        <ListFilter size={15} aria-hidden />
                        Filters
                    </Button>
                </div>

                {/* Its own line. The one toggle sitting at the end of a row
                    of platform chips read as another chip. */}
                <div className="hidden items-center gap-5 border-t border-subtle pt-3.5 lg:flex">
                    {toggles}
                </div>
            </div>

            {sheetOpen && (
                <Popup
                    onClose={() => setSheetOpen(false)}
                    titleId="library-filters-title"
                    width="w-full sm:max-w-md"
                    title="Filters"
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
                        {inSheet}
                        {toggles}
                    </div>
                </Popup>
            )}
        </>
    );
};

export default LibraryFilters;
