import { Link } from "react-router-dom";
import { CONTACT_EMAIL } from "@playrates/shared";
import ProsePage from "./ProsePage";

const Email = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>;

const External = ({ href, children }: { href: string; children: string }) => (
    <a href={href} target="_blank" rel="noreferrer noopener">
        {children}
    </a>
);

/* When the substance of this page changes, move the date. */
const UPDATED = "2026-12-25";

const PrivacyPage = () => (
    <ProsePage
        title="Privacy policy"
        tabTitle="Privacy"
        summary="What PlayRates keeps about you and why."
        updated={UPDATED}
    >
        <h2>The short version</h2>
        <p>
            PlayRates stores what you give it: your email address, your profile
            and the games you log. It uses that to run the site and for nothing
            else. There are no ads or tracking cookies, and nothing is sold. You
            can download everything or delete your account from{" "}
            <Link to="/settings">Settings</Link> whenever you like. If your
            child has an account, there’s a{" "}
            <a href="#parents">part for parents</a> further down.
        </p>

        <h2>Who we are</h2>
        <p>
            PlayRates is run by Callum Burgoyne, an individual in the UK, who is
            the data controller for this site. That’s the legal way of saying
            who decides what happens to your information and is responsible for
            it. “We” on this page means PlayRates. You can reach us at <Email />
            .
        </p>

        <h2>What we store</h2>
        <h3>When you make an account</h3>
        <ul>
            <li>
                Your email address and a password. The password is stored as a
                hash by Supabase, so we never see it.
            </li>
            <li>
                If you log in with Google or Discord instead, no password. That
                service tells us your email address and your account ID there.
                It also sends your name and profile picture, which Supabase
                keeps with your log-in record, but PlayRates doesn’t use them:
                your username and picture are the ones you choose here.
            </li>
            <li>
                A username, and if you add them, a first name, a bio, a profile
                picture and a profile colour.
            </li>
            <li>
                If you add it, your date of birth. Your profile only ever shows
                the age it makes, to whoever you choose. The date itself stays
                with you.
            </li>
            <li>
                Your settings, like your time zone and whether adult games are
                shown to you. If you turn adult games on, that you confirmed
                you’re 18 or over, and when.
            </li>
            <li>
                Which emails you want. Account emails, like password resets,
                always send. The others, about friend requests, replies,
                reactions and loves, gifts and invites, wishlist release days,
                streak reminders, news and tips for getting started, you can
                turn on or off one by one in{" "}
                <Link to="/settings?section=emails">Settings</Link> or with the
                link at the bottom of any email. Reminders are off unless you
                turn them on, and news and tips are off unless you ticked their
                boxes when you signed up. Tips are four emails at most in your
                first two weeks, and which you get depends on what you’ve logged
                and what you said brings you here.
            </li>
        </ul>

        <h3>When you use the site</h3>
        <ul>
            <li>
                The games you log, with their status, rating, hours and dates.
            </li>
            <li>
                Reviews you write, and the reviews and messages you vote on.
            </li>
            <li>
                Your friends and friend requests, and the notifications they
                create.
            </li>
            <li>
                Threads and messages you post in the community, and any pictures
                you upload with them.
            </li>
            <li>Reports you send about other people’s posts.</li>
            <li>
                Feedback you send: your score, your message and the page you
                were on. Only we see it, and we might email you back about it.
            </li>
            <li>
                Your picks for who wins at events like awards nights. Only the
                total for each nominee is shown to anyone else.
            </li>
            <li>
                If you turn on push notifications, the address your browser
                gives for them, the keys that encrypt them and which browser it
                is.
            </li>
            <li>
                If you import from Steam, the games you choose to add, with
                their hours and achievements from Steam. Your Steam profile and
                the rest of your library aren’t kept.
            </li>
        </ul>

        <h3>In the background</h3>
        <ul>
            <li>
                When you were last active, so your friends can see if you’re
                online, and your profile can show the day you were last on. It
                updates every couple of minutes while the site is open. You
                choose who sees each in Settings. To begin with, only your
                friends can see when you’re online.
            </li>
            <li>
                Which days you used the site. We use this to count active users.
            </li>
            <li>
                When we’ve offered to add a game to your favourites or asked you
                for a review of it, and which game it was, so we don’t ask
                twice.
            </li>
            <li>
                What you say brings you here when you join, the kinds of game
                you pick and how far through the welcome you’ve got, so we can
                suggest games and take you back to your place.
            </li>
            <li>
                Which steps of the welcome you open, whether you continue, skip,
                go back or import, and whether you’re on a phone or a computer,
                so we can see where people get stuck. Not what you type.
            </li>
            <li>
                An activity log of things like new logs, reviews and posts,
                members you block, and when you use features such as the game
                picker or open a Wrapped. We use it to keep an eye on the site.
                It includes your username and short excerpts of what you post.
            </li>
            <li>
                Searches that had to look beyond the PlayRates catalogue, along
                with your account ID, so we can see what brings new games in.
            </li>
            <li>
                If something breaks while you’re using the site, a record of the
                error with your account ID and the page you were on, so we can
                fix it. For an error in your browser, it also notes which
                browser and which version of PlayRates it was.
            </li>
            <li>
                Your ratings are compared with other members’ to suggest people
                who rate games like you. Only profiles open to everyone take
                part, and only the match is shown, never the working.
            </li>
        </ul>
        <p>
            We don’t keep your IP address in the database, and we only have your
            date of birth if you add it.
        </p>

        <h2>Why, and the legal part</h2>
        <p>
            Data protection law asks us to name a lawful basis for everything we
            do with your data. In plain terms:
        </p>
        <ul>
            <li>
                <strong>Running your account</strong> (contract). Storing your
                profile, logs, reviews, posts and friends is the service you
                signed up for.
            </li>
            <li>
                <strong>Keeping the site working and safe</strong> (legitimate
                interests). Error records, the activity log, rate limits and
                handling reports. We need these to fix problems and deal with
                abuse.
            </li>
            <li>
                <strong>Knowing roughly how the site is used</strong>{" "}
                (legitimate interests). Active days, search records and Vercel’s
                visit counts, which only ever turn into totals on our admin
                dashboard.
            </li>
        </ul>
        <p>
            We don’t use your data for advertising or profiling, and no
            decisions about you are made automatically.
        </p>

        <h2>Who else handles it</h2>
        <p>
            Four companies help run PlayRates. They process data for us and only
            for that:
        </p>
        <ul>
            <li>
                <strong>Supabase</strong> hosts the database, log-in and
                uploaded pictures. Your data is stored in Frankfurt, Germany.
            </li>
            <li>
                <strong>Vercel</strong> hosts the website and the API. It keeps
                short-lived request logs, which include IP addresses. Its Web
                Analytics and Speed Insights count page views and measure how
                fast pages load, without cookies and without keeping your IP
                address. Vercel is based in the US.
            </li>
            <li>
                <strong>Resend</strong> sends PlayRates’ emails. It gets your
                email address, your username and what’s in each email, keeps a
                list of who wants news emails, and tells PlayRates whether each
                email arrived. Resend is based in the US.
            </li>
            <li>
                <strong>Upstash</strong> keeps the counts behind rate limits,
                which stop anyone sending too many requests at once. A count is
                kept against your IP address for about a minute. Upstash is
                based in the US.
            </li>
        </ul>
        <p>
            A couple of others see a little about your visit without us passing
            anything on:
        </p>
        <ul>
            <li>
                <strong>Google</strong> and <strong>Discord</strong>, if you log
                in with one of them. They know you logged in to PlayRates, under
                their own privacy policies.
            </li>
            <li>
                <strong>IGDB</strong>, which Twitch runs, supplies game details.
                When a search needs to look beyond the PlayRates catalogue, our
                server sends IGDB the search words, with nothing that identifies
                you.
            </li>
            <li>
                Covers and artwork load straight from <strong>IGDB</strong>’s
                image servers, so your browser connects to them and they see
                your IP address, the same as any site that shows their images.
            </li>
            <li>
                <strong>Cloudflare Turnstile</strong> checks the sign-up and
                log-in forms aren’t being filled in by a bot. It runs in your
                browser, so Cloudflare sees your IP address and details about
                your browser, under its own privacy policy.
            </li>
            <li>
                <strong>Steam</strong>, if you import from it. Our server sends
                Steam your profile ID to get your list of games and your
                achievements in them.
            </li>
            <li>
                Your browser’s <strong>push service</strong>, if you turn on
                push notifications: Google’s for Chrome, Apple’s for Safari,
                Mozilla’s for Firefox, Microsoft’s for Edge. It delivers them,
                but what’s in each one is encrypted so only your browser can
                read it.
            </li>
        </ul>
        <p>
            We don’t sell your data or share it with anyone else, unless the law
            makes us.
        </p>

        <h2>Data outside the UK</h2>
        <p>
            Supabase keeps your data in the EU, which UK law already treats as
            safe to send data to. Vercel, Resend and Upstash are in the US, and
            transfers to them are covered by the safeguards in their data
            processing agreements.
        </p>

        <h2>How long we keep it</h2>
        <p>
            Everything tied to your account stays until you delete the account.
            When you do:
        </p>
        <ul>
            <li>
                Your profile, picture, logs, reviews, votes, friendships,
                notifications and feedback are deleted straight away.
            </li>
            <li>
                Your entries in the activity log are deleted, and your search
                and error records stop being linked to you.
            </li>
            <li>
                Community threads and messages you posted stay up, so the
                conversations around them still make sense, but your name comes
                off them and they show as from a deleted account. If you want
                them gone as well, delete them before you close your account, or
                email us.
            </li>
            <li>
                Reports you sent stay, without your name on them, so we still
                know what was reported.
            </li>
        </ul>
        <p>
            Some things go sooner, whatever happens to your account. Error
            records are deleted after 90 days, the record of which emails went
            to you and whether they arrived after 30 days, and search records
            after two years. Push notification details go when you turn them
            off, or when your browser’s push service says the browser is gone.
        </p>
        <p>
            Vercel’s request logs and Supabase’s log-in logs are kept for a
            short time by them and then deleted automatically.
        </p>

        <h2>Your rights</h2>
        <ul>
            <li>
                <strong>Get a copy</strong> of your data with Export my data in
                Settings. It downloads as a JSON file.
            </li>
            <li>
                <strong>Correct it</strong>. You can change most of it yourself
                in Settings or on your profile. For anything you can’t, email
                us.
            </li>
            <li>
                <strong>Delete it</strong> with Delete account in Settings. It’s
                immediate and can’t be undone.
            </li>
            <li>
                <strong>Object</strong> to, or ask us to limit, anything we do
                on the basis of legitimate interests.
            </li>
        </ul>
        <p>
            For any of these, email <Email />. We’ll reply within a month, which
            is the legal limit, and usually much sooner. We may ask you to write
            from the address on your account so we know it’s you.
        </p>
        <p>
            If you’re unhappy with how we’ve handled your data, you can complain
            to the{" "}
            <External href="https://ico.org.uk/make-a-complaint/">
                Information Commissioner’s Office
            </External>
            . If you live in the EU, you can go to your local data protection
            authority instead. We’d like the chance to put it right first,
            though.
        </p>

        <h2>Cookies and local storage</h2>
        <p>
            PlayRates doesn’t set any cookies. Your browser keeps these in its
            local storage:
        </p>
        <ul>
            <li>
                <code>playrates-theme</code>, whether you chose light or dark.
            </li>
            <li>
                <code>sb-…-auth-token</code>, your log-in session, so you stay
                logged in.
            </li>
            <li>
                <code>playrates-draft:thread</code>, a community thread you
                started writing, until you post it or clear it.
            </li>
            <li>
                <code>playrates:last-system</code>, the console you last logged
                a game on, to offer it first next time.
            </li>
            <li>
                <code>pr_ref</code>, the username on an invite link you
                followed, for up to 30 days, so they get the credit if you join.
            </li>
        </ul>
        <p>
            Two more are kept only until you close the tab:{" "}
            <code>pr_invite_banner_closed</code>, when you close the invite
            banner, and <code>playrates:reloaded-for-new-build</code>, so a page
            that reloads for a new version of the site doesn’t do it twice.
        </p>
        <p>
            So PlayRates opens without a connection, a small background script,
            the service worker, keeps a copy of the site’s code and of the last
            page you loaded. While you’re logged in, what you’ve seen on
            PlayRates (your shelves, logs and profile, and the pages you’ve
            opened) is also kept in your browser’s IndexedDB storage, for up to
            a week, so you can read it offline. It’s deleted when you log out,
            and never sent anywhere.
        </p>
        <p>
            All of them are there for things you asked for or that the site
            needs to work, so there’s no cookie banner. Vercel’s analytics
            script counts visits without cookies or anything stored in your
            browser. There are no advertising scripts.
        </p>

        <h2 id="parents">For parents</h2>
        <p>
            You need to be 13 or older to make an account. If someone under 13
            has signed up, email us and we’ll delete the account.
        </p>
        <h3>Who can see their profile</h3>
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
        <h3>Who can contact them</h3>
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
            seems to be under 13. If you’re worried about something on the site,
            email us a link to it.
        </p>
        <h3>The games they see</h3>
        <p>
            Games with sexual content stay hidden unless a member turns them on
            and confirms they’re 18 or over. The games suggested when they first
            join leave out anything rated for adults (ESRB Mature or PEGI 18),
            and each game’s page shows its age ratings where they’re known.
        </p>

        <h2>Changes to this policy</h2>
        <p>
            If we change this policy in a way that matters, we’ll say so on the
            site before it takes effect. The date at the top shows when it last
            changed.
        </p>
    </ProsePage>
);

export default PrivacyPage;
