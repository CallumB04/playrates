-- A shelf's "Avg. time to beat" reads the main story time, and the one with
-- extras stays for the code that came before it.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(2);

insert into auth.users (id, email, raw_user_meta_data)
values ('e2000000-0000-4000-8000-000000000001', 'm@test.test', '{"username":"main_story_a"}');
insert into public.games (slug, title, time_to_beat_hastily, time_to_beat_normally)
values ('main-story', 'Main Story', 3600, 7200);
insert into public.game_logs (user_id, game_id, status)
select 'e2000000-0000-4000-8000-000000000001', id, 'backlog'
from public.games where slug = 'main-story';

select is(
    (select array[game_main_story_time, game_time_to_beat]
     from public.game_log_rollups
     where user_id = 'e2000000-0000-4000-8000-000000000001'),
    array[3600, 7200],
    'gives the main story time beside the one with extras');

select ok(
    not has_table_privilege('authenticated', 'public.game_log_rollups', 'select')
    and not has_table_privilege('anon', 'public.game_log_rollups', 'select'),
    'only the API can read the view');

select * from finish();
rollback;
