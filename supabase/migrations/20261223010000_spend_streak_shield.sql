-- Two requests landing together each took a shield for the same missed
-- week: the item went in one call and the week was written in another. Now
-- both happen in one. The week is claimed first, and its primary key makes
-- the second request wait, find it covered and leave the shields alone.

set search_path = pg_catalog, public;

-- True when this call spent one; false when the week was covered already or
-- there was none to spend.
create or replace function public.spend_streak_shield(p_user uuid, p_week date)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    insert into public.streak_shields_used (user_id, week)
    values (p_user, p_week)
    on conflict do nothing;
    if not found then
        return false;
    end if;

    update public.user_items set quantity = quantity - 1
    where user_id = p_user and item = 'streak_shield' and quantity > 0;
    if not found then
        delete from public.streak_shields_used
        where user_id = p_user and week = p_week;
        return false;
    end if;
    return true;
end;
$$;

revoke execute on function public.spend_streak_shield(uuid, date)
    from anon, authenticated, public;
