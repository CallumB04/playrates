-- The database's size, kept once a day.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

delete from public.database_sizes;
select cmp_ok(record_database_size(), '>', 1000000::bigint, 'it measures the real thing');
select lives_ok($$select record_database_size()$$, 'twice in a day is fine');
select is((select count(*)::int from public.database_sizes), 1, 'and keeps one a day');
select ok(not has_function_privilege('authenticated', 'public.record_database_size()', 'execute')
    and not has_table_privilege('authenticated', 'public.database_sizes', 'select'),
    'only the API may measure or read it');

select * from finish();
rollback;
