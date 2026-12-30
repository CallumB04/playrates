-- Where each of a page of members is on their way in, for the admin's list of
-- people: 'done' once they've finished, otherwise the furthest step they
-- reached. Read as admin_welcome does, but for anyone, whenever they joined.

set search_path = pg_catalog, public;

create or replace function public.admin_welcome_steps(p_users uuid[])
returns table (user_id uuid, step text)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select p.id,
           case when p.onboarded_at is not null then 'done'
                when e.step is not null then e.step
                when u.email_confirmed_at is null then 'joined'
                when p.username_chosen_at is null then 'confirmed'
                else 'username' end
    from public.profiles p
    join auth.users u on u.id = p.id
    left join lateral (
        select w.step
        from public.welcome_events w
        where w.user_id = p.id
        order by array_position(
            array['you', 'privacy', 'games', 'rate', 'tour', 'done'], w.step) desc
        limit 1
    ) e on true
    where p.id = any (p_users);
$$;

revoke execute on function public.admin_welcome_steps(uuid[])
    from anon, authenticated, public;
