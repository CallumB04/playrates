-- Games played since a Gaming 25 last changed.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values ('c1000000-0000-4000-8000-000000000001', 'c1@test.test', '{"username":"plays_1"}', '{"provider":"email"}');
create temp table me on commit drop as select id from public.profiles where username = 'plays_1';
insert into public.games (slug, title) select 'pl-' || n, 'Play ' || n from generate_series(1, 5) n;
create temp table g on commit drop as
    select id, row_number() over (order by id) as n from public.games where slug like 'pl-%';
create function pg_temp.play(p_n int, p_log bigint default 0) returns int language sql as $$
    select record_gaming_25_play((select id from me), (select id from g where n = p_n), p_log);
$$;

select is(pg_temp.play(1), null, 'nothing counts without a Gaming 25');
select set_gaming_25_pick((select id from me), 'favourite', (select id from g where n = 5));
-- One transaction is one moment, so the grid is put in the past.
update public.gaming_25s set updated_at = now() - interval '1 day' where user_id = (select id from me);
select is(pg_temp.play(1), 1, 'the first game played since');
select is(pg_temp.play(1), null, 'counts once');
select is(pg_temp.play(2), 2, 'then the second');
select is(pg_temp.play(5), null, 'one already in it doesn''t');
insert into public.game_logs (user_id, game_id, status) select me.id, g.id, 'played' from me, g where g.n = 3;
select is(pg_temp.play(3, 0), null, 'nor one already played on another platform');

update public.gaming_25_plays set played_at = now() - interval '2 days';
select is(pg_temp.play(4), 1, 'a change to the grid starts the count again');
select ok(not has_function_privilege('authenticated', 'public.record_gaming_25_play(uuid, bigint, bigint)', 'execute')
    and not has_table_privilege('authenticated', 'public.gaming_25_plays', 'select'), 'only the API may count');

select * from finish();
rollback;
