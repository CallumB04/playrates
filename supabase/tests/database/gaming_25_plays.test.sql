-- When a member is asked whether their Gaming 25 is due a change.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values ('c1000000-0000-4000-8000-000000000001', 'c1@test.test', '{"username":"plays_1"}', '{"provider":"email"}');
create temp table me on commit drop as select id from public.profiles where username = 'plays_1';
insert into public.games (slug, title) select 'pl-' || lpad(n::text, 2, '0'), 'Play ' || n from generate_series(1, 40) n;
create temp table g on commit drop as
    select id, row_number() over (order by slug) as n from public.games where slug like 'pl-%';
create function pg_temp.play(p_n int) returns int language sql as $$
    select record_gaming_25_play((select id from me), (select id from g where n = p_n), 0);
$$;
-- The last answer of a run of plays.
create function pg_temp.plays(p_from int, p_to int) returns int language plpgsql as $$
declare answer int;
begin
    for i in p_from..p_to loop answer := coalesce(pg_temp.play(i), answer); end loop;
    return answer;
end $$;
create function pg_temp.counted() returns bigint language sql as $$
    select count(*) from public.gaming_25_plays where user_id = (select id from me);
$$;
-- One transaction is one moment, so time passes by moving the past back.
create function pg_temp.days_pass(p_days int) returns void language plpgsql as $$
begin
    update public.gaming_25s set updated_at = updated_at - make_interval(days => p_days) where user_id = (select id from me);
    update public.gaming_25_plays set played_at = played_at - make_interval(days => p_days);
    update public.gaming_25_asks set asked_at = asked_at - make_interval(days => p_days);
end $$;

select pg_temp.play(1);
select is(pg_temp.counted(), 0::bigint, 'nothing counts without a Gaming 25');
select set_gaming_25_pick((select id from me), 'favourite', (select id from g where n = 40));
select pg_temp.days_pass(1);
select pg_temp.play(1), pg_temp.play(1), pg_temp.play(40);
select is(pg_temp.counted(), 1::bigint, 'a game counts once, and one already in it doesn''t');
insert into public.game_logs (user_id, game_id, status) select me.id, g.id, 'played' from me, g where g.n = 39;
select pg_temp.play(39);
select is(pg_temp.counted(), 1::bigint, 'nor one already played on another platform');

select is(pg_temp.plays(2, 9), null, 'nobody is asked within a week of changing it');
select pg_temp.days_pass(8);
select is(pg_temp.play(10), 10, 'then the next game played asks, with how many it has been');
select is(pg_temp.plays(11, 20), null, 'and a long day of logging asks once');
select pg_temp.days_pass(8);
select is(pg_temp.play(21), null, 'nor again a week later');
select pg_temp.days_pass(7);
insert into public.notifications (user_id, kind, data) select id, 'gaming_25_nudge', '{"games":10}' from me;
select is(pg_temp.play(22), null, 'nor while the last ask is unread');
update public.notifications set read_at = now() where kind = 'gaming_25_nudge';
select is(pg_temp.play(23), 23, 'but two weeks on, having read it, it asks again');
select pg_temp.days_pass(15);
select is(pg_temp.plays(24, 28), null, 'the wait is longer each time');
select pg_temp.days_pass(15);
select is(pg_temp.play(29), 29, 'four weeks this time');

update public.gaming_25s set updated_at = now() - interval '1 hour' where user_id = (select id from me);
update public.gaming_25_plays set played_at = played_at - interval '1 day';
update public.gaming_25_asks set asked_at = asked_at - interval '1 day';
select pg_temp.play(30);
select is(pg_temp.counted(), 1::bigint, 'a change to the grid starts the count again');
select is((select count(*) from public.gaming_25_asks where user_id = (select id from me)), 0::bigint, 'and forgets it asked');

select ok(not has_function_privilege('authenticated', 'public.record_gaming_25_play(uuid, bigint, bigint)', 'execute')
    and not has_table_privilege('authenticated', 'public.gaming_25_plays', 'select')
    and not has_table_privilege('authenticated', 'public.gaming_25_asks', 'select'), 'only the API may count');

select * from finish();
rollback;
