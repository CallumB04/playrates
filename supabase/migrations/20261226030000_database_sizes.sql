-- The plan's database limit was only ever found by looking for it. The size
-- is kept once a day, so the Health page can say how fast it grows and
-- roughly when it fills up.

set search_path = pg_catalog, public;

create table public.database_sizes (
    day date primary key,
    bytes bigint not null check (bytes > 0)
);
alter table public.database_sizes enable row level security;
revoke all on public.database_sizes from anon, authenticated;

-- Every database on the server, as Supabase counts it against the plan.
create or replace function public.database_bytes()
returns bigint
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select sum(pg_database_size(datname))::bigint
    from pg_database
    where has_database_privilege(datname, 'connect');
$$;
revoke execute on function public.database_bytes() from anon, authenticated, public;

create or replace function public.record_database_size()
returns bigint
language sql
security definer
set search_path = pg_catalog, public
as $$
    insert into public.database_sizes (day, bytes)
    values ((now() at time zone 'utc')::date, public.database_bytes())
    on conflict (day) do update set bytes = excluded.bytes
    returning bytes;
$$;
revoke execute on function public.record_database_size() from anon, authenticated, public;
