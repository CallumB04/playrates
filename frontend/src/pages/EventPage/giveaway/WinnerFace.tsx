import type { GiveawayPerson, ProfileAccent } from "@playrates/shared";
import ProfilePicture, {
    type AvatarVariant,
} from "../../../components/ProfilePicture";

/** Someone in the giveaway, by their picture, or their initial where
 *  their profile isn't open to everyone. */
const WinnerFace = ({
    person,
    variant,
}: {
    person: GiveawayPerson;
    variant: AvatarVariant;
}) => (
    <ProfilePicture
        variant={variant}
        file={person.avatarUrl ?? ""}
        username={person.username ?? "PlayRates"}
        accent={person.accent as ProfileAccent}
        link={false}
    />
);

export default WinnerFace;
