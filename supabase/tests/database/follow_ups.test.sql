-- The offers made after a save, and the second day's note.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(15);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select ('fb00000' || i || '-0000-4000-8000-000000000001')::uuid, 'fu' || i || '@test.test',
       jsonb_build_object('username', 'fu_' || i), '{"provider":"email"}'
from generate_series(1, 4) i;
update profiles set profile_visibility = 'everyone', created_at = now() - interval '10 days'
where username::text like 'fu\_%';
update profiles set created_at = now() - interval '30 hours' where username = 'fu_1';

insert into games (slug, title) values ('fu-loved', 'Loved'), ('fu-alone', 'Alone');
create function pg_temp.member(n int) returns uuid language sql as $$
    select id from profiles where username = 'fu_' || n;
$$;
create function pg_temp.game(s text) returns bigint language sql as $$
    select id from games where slug = s;
$$;
insert into game_logs (user_id, game_id, status, played_status, rating) values
    (pg_temp.member(1), pg_temp.game('fu-loved'), 'played', 'finished', 9),
    (pg_temp.member(1), pg_temp.game('fu-alone'), 'played', null, 10),
    (pg_temp.member(2), pg_temp.game('fu-loved'), 'played', null, 8),
    (pg_temp.member(3), pg_temp.game('fu-loved'), 'played', null, 10),
    (pg_temp.member(4), pg_temp.game('fu-loved'), 'played', null, 7.5);

select results_eq(
    $$select rating, finished, reviewed, favourite, favourites, adult
      from follow_up_facts(pg_temp.member(1), pg_temp.game('fu-loved'))$$,
    $$values (9::numeric, true, false, false, 0, false)$$, 'where someone stands with a game');
select is_empty(
    $$select * from follow_up_facts(pg_temp.member(2), pg_temp.game('fu-alone'))$$,
    'nothing for a game they have not logged');

create function pg_temp.told() returns table (game bigint, people int) language sql as $$
    select game_id, people from claim_loved_too(now(), 100000) where user_id = pg_temp.member(1);
$$;
create function pg_temp.forget() returns void language sql as $$
    delete from follow_ups where kind = 'loved_too';
$$;

select results_eq('select * from pg_temp.told()',
    $$values (pg_temp.game('fu-loved'), 2)$$, 'those who rated it 8 or more, and not themselves');
select is_empty('select * from pg_temp.told()', 'only ever once');
select pg_temp.forget();

update profiles set profile_visibility = 'friends' where username = 'fu_2';
select is_empty('select * from pg_temp.told()', 'a profile not open to everyone is not counted');
update profiles set profile_visibility = 'everyone' where username = 'fu_2';

insert into blocks (blocker_id, blocked_id) values (pg_temp.member(3), pg_temp.member(1));
select is_empty('select * from pg_temp.told()', 'nor someone who has blocked them');
delete from blocks where blocker_id = pg_temp.member(3);

update games set has_sexual_content = true where slug = 'fu-loved';
select is_empty('select * from pg_temp.told()', 'an adult game is not mentioned');
update games set has_sexual_content = false where slug = 'fu-loved';

update profiles set created_at = now() - interval '20 hours' where username = 'fu_1';
select is_empty('select * from pg_temp.told()', 'not on the first day');
update profiles set created_at = now() - interval '4 days' where username = 'fu_1';
select is_empty('select * from pg_temp.told()', 'nor days later');
update profiles set created_at = now() - interval '60 hours' where username = 'fu_1';
select isnt_empty('select * from pg_temp.told()', 'though a missed run is made up for');

insert into follow_ups (user_id, kind, game_id)
values (pg_temp.member(1), 'favourite', pg_temp.game('fu-loved'));
select pass('an offer about the same game is its own thing');
select throws_ok(
    $$insert into follow_ups (user_id, kind, game_id)
      values (pg_temp.member(1), 'review', pg_temp.game('fu-loved'))$$,
    '23505', null, 'but a game has one offer, whichever it was');

select ok(not has_table_privilege('authenticated', 'public.follow_ups', 'select'),
    'the table is not open to the browser');
select ok(not has_function_privilege('authenticated', 'public.claim_loved_too(timestamptz, int)', 'execute')
      and not has_function_privilege('authenticated', 'public.follow_up_facts(uuid, bigint)', 'execute'),
    'nor are its functions');

delete from auth.users where email = 'fu1@test.test';
select is_empty($$select 1 from follow_ups f where not exists
                  (select 1 from profiles p where p.id = f.user_id)$$, 'they go with the account');

select * from finish();
rollback;
