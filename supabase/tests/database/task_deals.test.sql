-- What tasks count, what decides who gets which, and the deals they're kept in.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(16);

insert into auth.users (id, email, raw_user_meta_data) values
    ('bb100000-0000-4000-8000-000000000001', 'td1@test.test', '{"username":"td_one"}'),
    ('bb200000-0000-4000-8000-000000000002', 'td2@test.test', '{"username":"td_two"}');

create function pg_temp.counted(p_source text) returns int language sql as $$
    select (count_task_sources('bb100000-0000-4000-8000-000000000001',
                               now() - interval '1 day', now() + interval '1 day')
            ->> p_source)::int;
$$;

select is((select row(unrated, rated, unsaid, playing, mastered, shared, friends)::text
           from task_facts('bb100000-0000-4000-8000-000000000001')),
          '(0,0,0,0,f,f,0)', 'someone new has nothing');
select isnt((select new_from from task_facts('bb100000-0000-4000-8000-000000000001')),
            null, 'the new tasks have a start');
select is(pg_temp.counted('log'), null, 'and has done nothing');

insert into games (slug, title) values
    ('td-a', 'TD A'), ('td-b', 'TD B'), ('td-c', 'TD C'), ('td-d', 'TD D');
insert into game_logs (user_id, game_id, status, played_status, rating)
select 'bb100000-0000-4000-8000-000000000001', g.id, v.status, v.ended, v.rating
from (values ('td-a', 'played', null, null), ('td-b', 'played', 'mastered', 9),
             ('td-c', 'playing', null, null), ('td-d', 'wishlist', null, null)
     ) v (slug, status, ended, rating)
join games g on g.slug = v.slug;

select is((select row(unrated, rated, unsaid, playing, mastered)::text
           from task_facts('bb100000-0000-4000-8000-000000000001')),
          '(2,1,1,1,t)', 'reads the shelf: a wish is nothing to rate');
select is(pg_temp.counted('log'), 3, 'a log counts, a wish doesn’t');
select is(pg_temp.counted('ending'), null, 'a game logged as finished isn’t one that now says');

update game_logs set played_status = 'retired'
where user_id = 'bb100000-0000-4000-8000-000000000001'
  and game_id = (select id from games where slug = 'td-a');
select is(pg_temp.counted('ending'), 1, 'saying how it went counts');

with l as (
    insert into game_lists (user_id, name)
    values ('bb100000-0000-4000-8000-000000000001', 'TD list') returning id
)
insert into game_list_items (list_id, game_id, position)
select l.id, g.id, 0 from l join games g on g.slug = 'td-a';
select is(pg_temp.counted('list_add'), 1, 'a game put on a list counts');
select is((select shared from task_facts('bb100000-0000-4000-8000-000000000001')),
          true, 'a list is something to react to');

select is(pg_temp.counted('start'), 1, 'a game logged as playing is one started');
update game_logs set status = 'playing', played_status = null
where user_id = 'bb100000-0000-4000-8000-000000000001'
  and game_id = (select id from games where slug = 'td-d');
select is(pg_temp.counted('start'), 2, 'and so is one moved off a wishlist');

insert into game_lists (user_id, name) values ('bb200000-0000-4000-8000-000000000002', 'TD other');
insert into game_list_votes (list_id, user_id)
select id, 'bb200000-0000-4000-8000-000000000002' from game_lists where name = 'TD other';
select is(pg_temp.counted('react'), null, 'someone else’s reaction is theirs');
insert into game_list_votes (list_id, user_id)
select id, 'bb100000-0000-4000-8000-000000000001' from game_lists where name in ('TD other', 'TD list');
select is(pg_temp.counted('react'), 1, 'reacting counts, but not to your own');

insert into task_deals (user_id, period, quests) values
    ('bb100000-0000-4000-8000-000000000001', 'w1', '{w_log1}'),
    ('bb200000-0000-4000-8000-000000000002', 'w1', '{w_rate1}');
update profiles set last_seen_at = now()
where id in ('bb100000-0000-4000-8000-000000000001');
select is((select deals from nudge_members(now() - interval '1 minute')
           where user_id = 'bb100000-0000-4000-8000-000000000001'),
          '{"w1": ["w_log1"]}'::jsonb, 'a reminder goes by the member’s own deal');

delete from auth.users where id = 'bb100000-0000-4000-8000-000000000001';
select is((select count(*)::int from task_deals
           where user_id = 'bb100000-0000-4000-8000-000000000001'),
          0, 'deals go with the account');
select ok(not has_table_privilege('authenticated', 'public.task_deals', 'select')
          and not has_function_privilege('authenticated', 'public.task_facts(uuid)', 'execute'),
          'neither is open to the browser');

select * from finish();
rollback;
