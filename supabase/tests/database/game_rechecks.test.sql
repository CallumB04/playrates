-- Which games to read from IGDB again, without touching the games themselves.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

update public.games set synced_at = now();
insert into public.games (slug, title, igdb_id, release_date, synced_at) values
    ('rc-1', 'Coming, never read', 990001, current_date + 60, null),
    ('rc-2', 'Coming, read last week', 990002, current_date + 60, now() - interval '7 days'),
    ('rc-3', 'Coming, just read', 990003, current_date + 60, now()),
    ('rc-4', 'Long out', 990004, current_date - 400, null);
select results_eq($$select igdb_id from games_to_recheck(10)$$, array[990001, 990002]::bigint[],
    'games to come, the longest unread first');
select mark_games_rechecked(array[990001]::bigint[]);
select results_eq($$select igdb_id from games_to_recheck(10)$$, array[990002]::bigint[],
    'one looked at waits its turn again');
select is((select synced_at from public.games where igdb_id = 990001), null, 'with its own row left alone');
select ok(not has_function_privilege('authenticated', 'public.games_to_recheck(int)', 'execute')
    and not has_function_privilege('authenticated', 'public.mark_games_rechecked(bigint[])', 'execute'),
    'only the API may ask');

select * from finish();
rollback;
