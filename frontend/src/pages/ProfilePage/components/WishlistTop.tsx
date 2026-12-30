import type { WishlistPage } from "@playrates/shared";
import { formatCount } from "../../../lib/format";
import { shelfPath } from "../../../lib/profilePaths";
import CoverRow from "./CoverRow";
import Section, { SeeAll } from "./Section";

/** The first six on someone's wishlist, in their order. */
export const WISHLIST_TOP = 6;

const WishlistTop = ({
    username,
    isOwner,
    wishlist,
}: {
    username: string;
    isOwner: boolean;
    wishlist: WishlistPage;
}) => (
    <Section
        title="Top of the wishlist"
        trailing={
            <SeeAll
                to={shelfPath(username, "wishlist")}
                label={`See all ${formatCount(wishlist.total)} on ${isOwner ? "your" : "their"} wishlist`}
            >
                {wishlist.total > WISHLIST_TOP
                    ? `All ${formatCount(wishlist.total)}`
                    : "Wishlist"}
            </SeeAll>
        }
    >
        <CoverRow
            games={wishlist.data
                .slice(0, WISHLIST_TOP)
                .map((entry) =>
                    entry.hidden || !entry.game ? null : entry.game
                )}
        />
    </Section>
);

export default WishlistTop;
