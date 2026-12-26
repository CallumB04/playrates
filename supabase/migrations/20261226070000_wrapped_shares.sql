-- A Wrapped is its owner's alone until they share it. A row is a year they
-- have shared; none is one they haven't, the ones already out among them.

set search_path = pg_catalog, public;

create table public.wrapped_shares (
    user_id uuid not null references public.profiles (id) on delete cascade,
    year int not null check (year between 2026 and 2200),
    shared_at timestamptz not null default now(),
    primary key (user_id, year)
);
alter table public.wrapped_shares enable row level security;
revoke all on public.wrapped_shares from anon, authenticated;
