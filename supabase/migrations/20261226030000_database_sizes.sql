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

-- What's taking the space, biggest first. Sizes as they are now, so only
-- asked for when an admin opens the Health page.
create or replace function public.database_tables(p_limit int)
returns table (name text, bytes bigint, index_bytes bigint, row_count bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select case when n.nspname = 'public' then c.relname::text
                else n.nspname || '.' || c.relname end,
           pg_total_relation_size(c.oid),
           pg_indexes_size(c.oid),
           -- The planner's own estimate: counting them would read them all.
           greatest(c.reltuples, 0)::bigint
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where c.relkind = 'r'
      and n.nspname not in ('pg_catalog', 'information_schema')
    order by 2 desc
    limit p_limit;
$$;
revoke execute on function public.database_tables(int) from anon, authenticated, public;
