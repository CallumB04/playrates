-- Supabase closes an account as supabase_auth_admin, which can't touch our
-- tables. A trigger that runs as rows go, and isn't security definer, stops
-- the whole deletion with "Database error deleting user".
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(2);

create temporary view delete_triggers as
select distinct p.oid, p.proname::text as name, p.prosecdef
from pg_trigger t
join pg_proc p on p.oid = t.tgfoid
join pg_class c on c.oid = t.tgrelid
where not t.tgisinternal
  and (t.tgtype & 8) = 8 -- on delete
  and c.relnamespace = 'public'::regnamespace;

select is_empty(
    $$select name from delete_triggers where not prosecdef$$,
    'every trigger that runs on a delete runs as its owner');
select is_empty(
    $$select name from delete_triggers
      where has_function_privilege('anon', oid, 'execute')
         or has_function_privilege('authenticated', oid, 'execute')$$,
    'and none of them can be called from the browser');

select * from finish();
rollback;
