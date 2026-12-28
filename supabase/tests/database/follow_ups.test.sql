-- The offers made after a save, and the second day's note.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(21);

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

create function pg_temp.friend() returns text language sql as $$
    select friend from follow_up_facts(pg_temp.member(1), pg_temp.game('fu-loved'));
$$;
insert into friendships (user_a_id, user_b_id, status, requested_by)
values (pg_temp.member(1), pg_temp.member(2), 'accepted', pg_temp.member(1));
insert into reviews (user_id, game_id, body, log_id)
select user_id, game_id, 'Good', id from game_logs
where game_id = pg_temp.game('fu-loved') and user_id in (pg_temp.member(2), pg_temp.member(3));
select is(pg_temp.friend(), 'fu_2', 'a friend who has reviewed it, and nobody else');
update reviews set is_public = false where user_id = pg_temp.member(2);
select is(pg_temp.friend(), null::text, 'not a review kept private');
update reviews set is_public = true where user_id = pg_temp.member(2);
update profiles set profile_visibility = 'private' where username = 'fu_2';
select is(pg_temp.friend(), null::text, 'nor one on a private profile');
update profiles set profile_visibility = 'everyone' where username = 'fu_2';

insert into games (slug, title, has_sexual_content)
values ('fu-next', 'Next', false), ('fu-adult', 'Adult', true), ('fu-going', 'Going', false);
insert into game_logs (user_id, game_id, status)
values (pg_temp.member(1), pg_temp.game('fu-next'), 'backlog'),
       (pg_temp.member(1), pg_temp.game('fu-adult'), 'backlog'),
       (pg_temp.member(1), pg_temp.game('fu-going'), 'playing');
select is(
    (select backlog from follow_up_facts(pg_temp.member(1), pg_temp.game('fu-loved'))),
    1, 'the backlog, without what is being played or an adult game');
select is(
    (select last_offer from follow_up_facts(pg_temp.member(1), pg_temp.game('fu-loved'))),
    null::text, 'no offer made yet');
delete from game_logs where game_id in (pg_temp.game('fu-next'), pg_temp.game('fu-adult'), pg_temp.game('fu-going'));
delete from friendships where user_a_id = pg_temp.member(1);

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
select is(
    (select last_offer from follow_up_facts(pg_temp.member(1), pg_temp.game('fu-loved'))),
    'favourite', 'the last offer, and not the second day''s note');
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
