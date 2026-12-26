-- Which years' Wrapped a member has shared.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(3);

insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data)
values ('d1000000-0000-4000-8000-0000000000f7', 'shares1@test.test', '{"username":"shares_1"}', '{"provider":"email"}');
insert into public.wrapped_shares (user_id, year) select id, 2026 from public.profiles where username = 'shares_1';

select ok(not has_table_privilege('authenticated', 'public.wrapped_shares', 'select')
    and not has_table_privilege('anon', 'public.wrapped_shares', 'select')
    and not has_table_privilege('authenticated', 'public.wrapped_shares', 'insert'), 'only the API may read or change them');
select ok((select relrowsecurity from pg_class where oid = 'public.wrapped_shares'::regclass), 'and row security is on');
delete from auth.users where email = 'shares1@test.test';
select is((select count(*) from public.wrapped_shares
    where user_id = 'd1000000-0000-4000-8000-0000000000f7'), 0::bigint, 'they go with the account');

select * from finish();
rollback;
