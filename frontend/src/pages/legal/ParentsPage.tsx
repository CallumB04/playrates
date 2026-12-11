import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "@playrates/shared";
import ProsePage from "./ProsePage";

const ParentsPage = () => (
    <ProsePage
        title="For parents"
        summary="What a teenager’s account on PlayRates can and can’t do, and how to keep it private."
    >
        <p>
            PlayRates is a place to keep track of the games you play: what
            you’ve finished, what you thought of it, and what’s next. Members
            can be 13 or over. If your child is younger than that, they
            shouldn’t have an account, and I’ll close it if you ask.
        </p>

        <h2>Who can see their profile</h2>
        <p>
            When they join, PlayRates asks who should see their profile:
            everyone, only their friends, or only them. It starts on friends.
            Their username and picture always show; their games, reviews, lists
            and friends follow that choice. They can change it any time in
            Settings, under Privacy, along with whether they show as online and
            whether their name appears on leaderboards.
        </p>
        <p>
            Their first name is hidden unless they choose to show it, and their
            age starts out shown only to friends. Threads and replies in the
            community are public, so anyone can read those.
        </p>

        <h2>Who can contact them</h2>
        <p>
            There are no private messages on PlayRates. Members talk in public
            threads about games, and can be friends. Your child can choose who
            may send them a friend request (everyone, friends of friends, or
            nobody), and can decline one without the other person being told.
        </p>
        <p>
            They can block anyone from the button on that person’s profile.
            Neither of them then sees the other’s threads, replies or reactions,
            and neither can send the other anything. Anything that breaks the
            rules can be reported from the Report button, including someone who
            seems to be under 13.
        </p>

        <h2>The games they see</h2>
        <p>
            Games with sexual content stay hidden unless a member turns them on
            and confirms they’re 18 or over. The games suggested when they first
            join leave out anything rated for adults (ESRB Mature or PEGI 18),
            and each game’s page shows its age ratings where they’re known.
        </p>

        <h2>Emails</h2>
        <p>
            News emails only go to people who tick the box when they join. Every
            other kind of email can be switched off in Settings.
        </p>

        <h2>Their data</h2>
        <p>
            They can download a copy of everything PlayRates keeps about them,
            or delete their account, from <Link to="/settings">Settings</Link>.
            The <Link to="/privacy">privacy policy</Link> says what’s kept and
            why.
        </p>

        <h2>Questions</h2>
        <p>
            Email me at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
            If you’re worried about something on the site, send a link to it and
            I’ll look at it.
        </p>
    </ProsePage>
);

export default ParentsPage;
