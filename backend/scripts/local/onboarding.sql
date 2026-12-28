-- The games the onboarding offers, from the catalogue just loaded.
select public.refresh_welcome_games();

-- Sixty people who joined lately, so the admin's Onboarding page has a story
-- to tell: how far each got, what they came for, and who came back. The ten
-- earliest had the old welcome. None of them can sign in, and running this
-- again adds no one twice.
do $$
declare
    names text[] := array[
        'mellowotter', 'driftwood', 'pinecone', 'gloaming', 'snowmelt', 'cloverleaf',
        'bluefinch', 'tinkerbox', 'moonjar', 'riverbend', 'softlanding', 'cartwheel',
        'inkwell', 'paperboat', 'fernhollow', 'nightowl', 'peppermill', 'skylark',
        'windfall', 'amberglow', 'thimble', 'corkscrew', 'dapplegrey', 'seaglass',
        'larkspur', 'honeycomb', 'lamplight', 'birchbark', 'gingersnap', 'hazelnut',
        'icebreaker', 'jackdaw', 'kitestring', 'lighthouse', 'marigold', 'nutmeg',
        'overcast', 'puddle', 'quicksilver', 'rainfall', 'sidequest', 'treeline',
        'undertow', 'violetsky', 'wildflower', 'yearling', 'zephyr', 'applecart',
        'buttercup', 'candlewick', 'daydream', 'elderberry', 'firefly', 'greenhouse',
        'hedgerow', 'ivyhouse', 'jumpstart', 'kindling', 'lantern', 'moorland'];
    n int;
    i int;
    uid uuid;
    born timestamptz;
    clock timestamptz;
    r float;
    place int;
    answer text;
    firstly text;
    route text[];
    at_step text;
    pressed text;
    liked text[];
    shelf text;
    logs int;
    stays float;
    d int;
begin
    perform setseed(0.42);
    for n in 1..60 loop
        uid := overlay(overlay(md5('joiner ' || n) placing '4' from 13) placing 'a' from 17)::uuid;
        continue when exists (select 1 from auth.users u where u.id = uid)
            or exists (select 1 from public.profiles p where p.username = names[n]::extensions.citext);
        born := now() - interval '3 hours'
                - case when n <= 50 then (n - 1) * interval '21 hours' else (n - 4) * interval '1 day' end
                - random() * interval '9 hours';
        r := random();
        place := case when r < 0.04 then 0 when r < 0.08 then 1 when r < 0.12 then 2
                      when r < 0.19 then 3 when r < 0.27 then 4 when r < 0.31 then 5
                      when r < 0.35 then 6 when r < 0.37 then 7 else 8 end;

        insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at,
                                raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                                confirmation_token, recovery_token, email_change, email_change_token_new)
        values (uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
                names[n] || '@joiner.playrates.test',
                case when place > 0 then born + interval '1 minute' end,
                jsonb_build_object('provider', case when place = 1 then 'google' else 'email' end),
                jsonb_build_object('username', names[n]), born, born, '', '', '', '');
        update public.profiles p
        set created_at = born, last_seen_at = born + interval '10 minutes',
            username_chosen_at = case when place <> 1 then born end,
            accent = (array['ember', 'amber', 'lime', 'jade', 'azure', 'violet', 'rose'])[n % 7 + 1]
        where p.id = uid;
        update public.activity_events e set created_at = born where e.actor_id = uid and e.kind = 'signup';
        insert into public.user_active_days values (uid, (born at time zone 'utc')::date) on conflict do nothing;
        clock := born + interval '90 seconds';

        -- The old welcome, for the ten who had it.
        if n > 50 then
            for i in 3..place loop
                at_step := (array['you', 'privacy', 'games', 'rate', 'tour', 'done'])[i - 2];
                insert into public.welcome_events (user_id, step, action, created_at) values (uid, at_step, 'open', clock);
                clock := clock + (15 + random() * 40) * interval '1 second';
                if i < place then
                    insert into public.welcome_events (user_id, step, action, created_at)
                    values (uid, at_step, case when at_step in ('you', 'rate') and random() < 0.3 then 'skip' else 'next' end, clock);
                end if;
            end loop;
            if place = 8 then update public.profiles p set onboarded_at = clock where p.id = uid; end if;
            continue;
        end if;
        continue when place < 3;

        r := random();
        answer := case when place = 3 then null when r < 0.42 then 'played' when r < 0.68 then 'backlog'
                       when r < 0.88 then 'new' else 'around' end;
        firstly := case when random() < 0.12 and answer is not null
                        then (array['played', 'backlog', 'new'])[1 + floor(random() * 3)::int] else answer end;
        route := array['question'] || case answer
                     when 'backlog' then array['backlog', 'spin']
                     when 'new' then array['genres', 'wishlist']
                     else array['played', 'played_rate'] end
                 || array['look', 'visibility', 'finish'];
        liked := case when answer = 'new' and place > 4 then (
            select array_agg(g) from (
                select g from unnest(array['adventure', 'shooter', 'rpg', 'platformer', 'racing', 'sports',
                                           'cosy', 'horror', 'puzzle', 'strategy', 'fighting', 'sandbox'])
                    with ordinality u (g, o)
                order by random() * (1 + o % 4) limit 3 + n % 3) picked) end;
        insert into public.onboardings (user_id, aim, first_aim, aim_at, step, genres, device, started_at)
        values (uid, answer, firstly, case when answer is not null then clock + interval '12 seconds' end,
                route[place - 2], coalesce(liked, '{}'),
                case when random() < 0.62 then 'phone' else 'computer' end, clock);

        if firstly <> answer then
            insert into public.welcome_events (user_id, step, action, created_at)
            values (uid, 'question', 'open', clock), (uid, 'question', 'next', clock + interval '12 seconds'),
                   (uid, case firstly when 'new' then 'genres' else firstly end, 'open', clock + interval '12 seconds'),
                   (uid, case firstly when 'new' then 'genres' else firstly end, 'back', clock + interval '20 seconds');
            clock := clock + interval '20 seconds';
        end if;
        logs := case when place < case answer when 'new' then 6 else 5 end or answer is null then 0
                     when answer = 'around' then 1 + floor(random() * 3)::int
                     else 2 + floor(random() * 8)::int end;
        for i in 3..place loop
            at_step := route[i - 2];
            insert into public.welcome_events (user_id, step, action, created_at) values (uid, at_step, 'open', clock);
            exit when i = 8;
            clock := clock + (12 + random() * 55) * interval '1 second';
            if at_step in ('played', 'backlog') and random() < 0.4 then
                pressed := case when random() < 0.65 then 'next' when random() < 0.7 then 'stop' end;
                insert into public.welcome_events (user_id, step, action, detail, created_at)
                select uid, 'import', a, case when n % 3 = 0 then 'sheet' else 'steam' end, clock + t * interval '50 seconds'
                from (values ('open', 0), (pressed, 1)) x (a, t) where a is not null;
                clock := clock + interval '1 minute';
                if pressed = 'next' and place > 4 then logs := logs + 12; end if;
            end if;
            if i < place then
                insert into public.welcome_events (user_id, step, action, created_at)
                values (uid, at_step, case when at_step in ('played_rate', 'spin') and random() < 0.35 then 'skip' else 'next' end, clock);
            end if;
        end loop;
        if place = 8 then
            update public.onboardings o set finished_at = clock where o.user_id = uid;
            update public.profiles p set onboarded_at = clock where p.id = uid;
        end if;

        shelf := case answer when 'backlog' then 'backlog' when 'new' then 'wishlist' else 'played' end;
        insert into public.game_logs (user_id, game_id, status, rating, created_at, updated_at)
        select uid, g.game_id, shelf,
               case when shelf = 'played' and random() < 0.6 then (10 + floor(random() * 11)) / 2 end,
               born + interval '4 minutes', born + interval '4 minutes'
        from (select w.game_id from public.welcome_games w
              where w.list = shelf
              group by w.game_id order by min(w.rank) * random() limit logs) g;
        update public.activity_events e set created_at = born + interval '4 minutes'
        where e.actor_id = uid and e.kind = 'log_added';

        -- Who comes back, and how often.
        stays := case when place < 8 then 0.02 when random() < 0.45 then 0 when answer = 'around' then 0.05 else 0.3 end;
        for d in 1..((now() at time zone 'utc')::date - (born at time zone 'utc')::date) loop
            if random() < stays then
                insert into public.user_active_days values (uid, (born at time zone 'utc')::date + d) on conflict do nothing;
                update public.profiles p set last_seen_at = least(born + d * interval '1 day', now()) where p.id = uid;
            end if;
        end loop;
    end loop;
end;
$$;
