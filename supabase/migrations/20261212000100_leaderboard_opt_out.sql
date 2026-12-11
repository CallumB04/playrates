-- A place on the site's and an awards night's leaderboards is a choice:
-- someone who'd rather not be named there keeps their rank but shows as a
-- hidden player, as a private profile already does.

set search_path = pg_catalog, public;

alter table public.profiles
    add column show_on_leaderboards boolean not null default true;
