-- The admin's activity log left out half of what people do: chests, award
-- picks, hype on reveals, games asked for and blocks all happened unseen.
-- Opening a Wrapped, using the game picker and finishing an import weren't kept
-- anywhere at all.

set search_path = pg_catalog, public;

create or replace function public.activity_from_daily_chests()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    insert into public.activity_events (actor_id, kind, data)
    values (new.user_id, 'chest_opened',
            jsonb_build_object('step', new.step, 'tokens', new.tokens));
    return null;
end;
$$;
revoke execute on function public.activity_from_daily_chests()
    from anon, authenticated, public;
create trigger daily_chests_activity
    after insert on public.daily_chests
    for each row execute function public.activity_from_daily_chests();

create or replace function public.activity_from_award_picks()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    if tg_op = 'UPDATE' and new.nominee_id = old.nominee_id then
        return null;
    end if;
    insert into public.activity_events (actor_id, kind, game_id, subject_id, data)
    select new.user_id, 'award_picked', n.game_id, c.id::text,
           jsonb_build_object(
               'category', c.name,
               'nominee', n.label,
               'event', e.name,
               'eventSlug', e.slug,
               'changed', tg_op = 'UPDATE'
           )
    from public.award_nominees n
    join public.award_categories c on c.id = n.category_id
    join public.events e on e.id = c.event_id
    where n.id = new.nominee_id;
    return null;
end;
$$;
revoke execute on function public.activity_from_award_picks()
    from anon, authenticated, public;
create trigger award_picks_activity
    after insert or update on public.award_picks
    for each row execute function public.activity_from_award_picks();

create or replace function public.activity_from_showcase_hype()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    insert into public.activity_events (actor_id, kind, game_id, subject_id, data)
    select new.user_id, 'reveal_hyped', r.game_id, r.id::text,
           jsonb_build_object('reveal', r.label, 'event', e.name, 'eventSlug', e.slug)
    from public.showcase_reveals r
    join public.events e on e.id = r.event_id
    where r.id = new.reveal_id;
    return null;
end;
$$;
revoke execute on function public.activity_from_showcase_hype()
    from anon, authenticated, public;
create trigger showcase_hype_activity
    after insert on public.showcase_hype
    for each row execute function public.activity_from_showcase_hype();

create or replace function public.activity_from_game_requests()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    insert into public.activity_events (actor_id, kind, subject_id, data)
    values (new.user_id, 'game_requested', new.id::text,
            jsonb_build_object('title', new.title));
    return null;
end;
$$;
revoke execute on function public.activity_from_game_requests()
    from anon, authenticated, public;
create trigger game_requests_activity
    after insert on public.game_requests
    for each row execute function public.activity_from_game_requests();

create or replace function public.activity_from_blocks()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    insert into public.activity_events (actor_id, kind, subject_id)
    values (new.blocker_id, 'member_blocked', new.blocked_id::text);
    return null;
end;
$$;
revoke execute on function public.activity_from_blocks()
    from anon, authenticated, public;
create trigger blocks_activity
    after insert on public.blocks
    for each row execute function public.activity_from_blocks();

-- For what the API sees and no table does. The same thing again inside the
-- window is one use: a Wrapped reloaded, or the game picker asking again as each
-- list is added. The lock is for two at once, which would both find none.
create or replace function public.record_activity_once(
    p_actor uuid,
    p_kind text,
    p_subject text,
    p_data jsonb,
    p_window interval
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
    perform pg_advisory_xact_lock(
        hashtextextended(p_actor::text || p_kind || coalesce(p_subject, ''), 0));
    if exists (
        select 1 from public.activity_events
        where actor_id = p_actor
          and kind = p_kind
          and subject_id is not distinct from p_subject
          and data = p_data
          and created_at > now() - p_window
    ) then
        return false;
    end if;
    insert into public.activity_events (actor_id, kind, subject_id, data)
    values (p_actor, p_kind, p_subject, p_data);
    return true;
end;
$$;
revoke execute on function public.record_activity_once(uuid, text, text, jsonb, interval)
    from anon, authenticated, public;

-- The same columns, naming who was blocked and whose Wrapped it was.
create or replace view public.admin_activity_feed
with (security_invoker = true) as
select
    e.id,
    e.kind,
    e.actor_id,
    e.game_id,
    e.subject_id,
    e.data,
    e.created_at,
    p.username as actor_username,
    p.avatar_url as actor_avatar_url,
    p.accent as actor_accent,
    g.title as game_title,
    coalesce(g.box_art_url, g.cover_url) as game_cover_url,
    sp.username as subject_username,
    m.plain_text as message_excerpt
from public.activity_events e
left join public.profiles p on p.id = e.actor_id
left join public.games g on g.id = e.game_id
left join public.profiles sp
    on e.kind ~ '^(friend_|gift_sent$|g25_loved$|referral_|member_blocked$|wrapped_opened$)'
    and sp.id::text = e.subject_id
left join public.community_messages m
    on m.id = case when e.kind like 'message\_%' then e.subject_id::bigint end;
revoke all on public.admin_activity_feed from anon, authenticated;

-- How many people did each kind, beside how often admin_activity_counts says.
create or replace function public.admin_activity_members(
    p_since timestamptz,
    p_user uuid,
    p_game bigint
)
returns table (kind text, members bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
    select e.kind, count(distinct e.actor_id)
    from public.activity_events e
    where (p_since is null or e.created_at >= p_since)
      and (p_user is null or e.actor_id = p_user)
      and (p_game is null or e.game_id = p_game)
    group by e.kind;
$$;
revoke execute on function public.admin_activity_members(timestamptz, uuid, bigint)
    from anon, authenticated, public;
