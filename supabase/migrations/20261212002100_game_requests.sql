-- Asking for a game the catalogue doesn't have. In the December 2026
-- persona test, searches for Skies of Arcadia, Frostpunk 2 and Wordle came
-- back empty with nowhere to go. A request is a row for the admins to work
-- through; it belongs to whoever asked, so it leaves with their account.

set search_path = pg_catalog, public;

create table public.game_requests (
    id bigint generated always as identity primary key,
    user_id uuid not null references public.profiles (id) on delete cascade,
    title text not null,
    -- Whatever helps find it: a year, a platform, a link.
    note text,
    status text not null default 'open',
    created_at timestamptz not null default now(),
    resolved_at timestamptz,

    constraint game_requests_title_len
        check (char_length(title) between 1 and 120),
    constraint game_requests_note_len
        check (note is null or char_length(note) <= 500),
    constraint game_requests_status
        check (status in ('open', 'added', 'dismissed')),
    constraint game_requests_resolved
        check ((status = 'open') = (resolved_at is null))
);

-- Asking twice for the same game while the first is open is one request.
create unique index game_requests_one_open
    on public.game_requests (user_id, lower(title))
    where status = 'open';

create index game_requests_open_idx
    on public.game_requests (created_at desc)
    where status = 'open';

create index game_requests_user_idx
    on public.game_requests (user_id);

alter table public.game_requests enable row level security;
revoke all on public.game_requests from anon, authenticated;
