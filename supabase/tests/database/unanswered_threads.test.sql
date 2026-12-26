-- Threads still waiting on a first answer.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(3);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
select ('b' || n || '000000-0000-4000-8000-00000000000' || n)::uuid, 'b' || n || '@test.test',
       jsonb_build_object('username', 'thread_' || n), '{"provider":"email"}'
from generate_series(1, 3) n;
create temp table who on commit drop as
    select username::text as name, id from public.profiles where username::text like 'thread\_%';
update public.profiles set is_admin = true where username = 'thread_3';

create temp table made (title text, author text, age interval) on commit drop;
insert into made values
    ('waiting', 'thread_1', '1 day'), ('talking to themselves', 'thread_1', '2 days'),
    ('answered', 'thread_1', '1 day'), ('answer deleted', 'thread_1', '3 days'),
    ('taken down', 'thread_1', '1 day'), ('an admin''s', 'thread_3', '1 day'),
    ('long ago', 'thread_1', '40 days');
insert into public.community_threads (subject_kind, topic, title, author_id, created_at)
select 'topic', 'general', m.title, w.id, timestamptz '2020-03-01' - m.age from made m join who w on w.name = m.author;
insert into public.community_messages (thread_id, author_id, body, is_opening, deleted_at)
select t.id, t.author_id, case when t.title <> 'taken down' then '{}'::jsonb end, true,
       case when t.title = 'taken down' then now() end
from public.community_threads t join made m on m.title = t.title;
insert into public.community_messages (thread_id, author_id, body, deleted_at)
select t.id, w.id, case when t.title <> 'answer deleted' then '{}'::jsonb end,
       case when t.title = 'answer deleted' then now() end
from public.community_threads t
join who w on w.name = case when t.title = 'talking to themselves' then 'thread_1' else 'thread_2' end
where t.title in ('talking to themselves', 'answered', 'answer deleted');

select results_eq(
    $$select title from admin_unanswered_threads('2020-02-01', 50) where created_at < '2020-03-02'$$,
    array['waiting', 'talking to themselves', 'answer deleted'],
    'waiting until someone else''s reply stands, less an admin''s own, one taken down and old ones');
select is((select total from admin_unanswered_threads('2020-02-01', 1)),
    (select count(*) from admin_unanswered_threads('2020-02-01', 5000)),
    'a short list still says how many there are');
select ok(not has_function_privilege('authenticated', 'public.admin_unanswered_threads(timestamptz, int)', 'execute'),
    'only the API may ask');

select * from finish();
rollback;
