-- Gamer IDs to add each other by (six testers wanted to swap them after
-- agreeing to play together) and links to a member's channels. Each is an
-- About field with a visibility of its own, applied by the API. The checks
-- hold what the API already validates, so a channel can only ever link to
-- its own site.

set search_path = pg_catalog, public;

alter table public.profiles
    add column psn text
        constraint profiles_psn_id check (psn ~ '^[A-Za-z][A-Za-z0-9_-]{2,15}$'),
    add column xbox text
        constraint profiles_xbox_gamertag check (xbox ~ '^[A-Za-z0-9 ]{1,15}(#[0-9]{1,4})?$'),
    add column switch_code text
        constraint profiles_switch_code check (switch_code ~ '^SW-[0-9]{4}-[0-9]{4}-[0-9]{4}$'),
    add column riot text
        constraint profiles_riot_id check (riot ~ '^[^#]{3,16}#[A-Za-z0-9]{3,5}$'),
    add column epic text
        constraint profiles_epic_name check (epic ~ '^[A-Za-z0-9 ._-]{3,16}$'),
    add column tiktok text
        constraint profiles_tiktok_is_tiktok check (
            tiktok ~ '^https://www\.tiktok\.com/@[A-Za-z0-9_.]{2,24}$'
        ),
    add column youtube text
        constraint profiles_youtube_is_youtube check (
            youtube ~ '^https://www\.youtube\.com/@[A-Za-z0-9_.-]{3,30}$'
        ),
    add column twitch text
        constraint profiles_twitch_is_twitch check (
            twitch ~ '^https://www\.twitch\.tv/[A-Za-z0-9_]{4,25}$'
        );
