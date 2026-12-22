import type { ProfileView } from "@playrates/shared";
import TabRow, {
    TabCount,
    TabLabel,
    TabRowLink,
} from "../../../components/ui/TabRow";
import { profilePath } from "../../../lib/profilePaths";
import { formatCount, plural } from "../../../lib/format";
import type { ProfileTab } from "../lib/profileViews";

const TABS: { tab: ProfileTab; label: string }[] = [
    { tab: "profile", label: "Profile" },
    { tab: "games", label: "Games" },
    { tab: "reviews", label: "Reviews" },
    { tab: "lists", label: "Lists" },
    { tab: "badges", label: "Badges" },
    { tab: "community", label: "Community" },
    { tab: "friends", label: "Friends" },
];

interface ProfileNavProps {
    username: string;
    active: ProfileTab;
    /** How many are behind each view, once known. The profile has none. */
    counts: Partial<Record<ProfileView, number>>;
    /** Friend requests waiting on the owner. Only ever set on your own. */
    requestCount?: number;
}

const pathOf = (username: string, tab: ProfileTab) =>
    profilePath(username, tab === "profile" ? undefined : tab);

const RequestsDot = ({ count }: { count: number }) => (
    <>
        <span aria-hidden className="size-1.5 rounded-full bg-brand" />
        <span className="sr-only">
            , {formatCount(count)} {plural(count, "request")} waiting
        </span>
    </>
);

/** The views of one profile, as one row of tabs at every width. Links
 *  rather than tabs, so each has a URL to share and the back button steps
 *  between them. */
const ProfileNav = ({
    username,
    active,
    counts,
    requestCount = 0,
}: ProfileNavProps) => {
    const countOf = (tab: ProfileTab) =>
        tab === "profile" ? undefined : counts[tab];

    return (
        <TabRow label="Profile" active={active}>
            {TABS.map(({ tab, label }) => {
                const count = countOf(tab);
                return (
                    <TabRowLink key={tab} to={pathOf(username, tab)} end>
                        {(isActive) => (
                            <>
                                <TabLabel>{label}</TabLabel>
                                {count !== undefined && (
                                    <TabCount value={count} active={isActive} />
                                )}
                                {tab === "friends" && requestCount > 0 && (
                                    <RequestsDot count={requestCount} />
                                )}
                            </>
                        )}
                    </TabRowLink>
                );
            })}
        </TabRow>
    );
};

export default ProfileNav;
