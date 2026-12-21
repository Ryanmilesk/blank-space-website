begin;

alter table public.bs_posts add column guest_exhibition boolean not null default false;
alter table bs_private.tracks add column guest_listening boolean not null default false;

-- The Storage bucket stays private. Only explicitly approved tracks in active public lounges qualify.
create function bs_private.guest_music_access(filename text) returns boolean
language sql stable security definer set search_path='' as $$
  select bs_private.enabled('voice_rooms') and bs_private.enabled('chat') and exists (
    select from bs_private.tracks t join bs_private.beats_queue q on q.track=t.id
    join bs_private.beats_lounges l on l.room=q.room
    join bs_private.voice_room_drafts r on r.id=l.room
    where t.path=filename and t.guest_listening and t.beats_license is not null
      and t.beats_seconds is not null and l.enabled and r.visibility='public' and not r.archived
  )
$$;
revoke all on function bs_private.guest_music_access(text) from public,anon,authenticated;
grant execute on function bs_private.guest_music_access(text) to anon,authenticated;
create policy guest_lounge_audio on storage.objects for select to anon,authenticated
  using(bucket_id='bs-radio' and bs_private.guest_music_access(name));

-- A private view keeps all three public read paths on one catalogue filter.
create view bs_private.guest_shop as
  select s.id,s.label,s.slot,s.design,s.rarity,s.price,c.id as collection,c.label as collection_label,
    c.description as collection_description
  from bs_private.shop s
  left join bs_private.shop_collection_items i on i.item=s.id
  left join bs_private.shop_collections c on c.id=i.collection
  left join bs_private.collection_culture rights on rights.collection=c.id
  where bs_private.enabled('shop') and bs_private.in_stock(s)
    and (c.id is null or (
      bs_private.enabled('shop_collections') and c.published
      and (rights.rights is distinct from 'licensed' or rights.permission_until>now())
    ));
revoke all on bs_private.guest_shop from public,anon,authenticated;

create view bs_private.guest_posts as
  select p.kind,p.title,p.body,p.starts_at,p.publish_at,p.guest_exhibition as exhibition
  from public.bs_posts p join public.bs_members m on m.id=p.author
  where p.featured and not p.restricted and not p.removed and not p.directed
    and p.parent_id is null and not m.suspended and p.kind in ('project','announcement','event')
    and p.publish_at<=now() and (p.expires_at is null or p.expires_at>now())
    and (p.kind<>'event' or p.starts_at>now()) and bs_private.enabled(p.kind);
revoke all on bs_private.guest_posts from public,anon,authenticated;

create or replace function public.bs_showcase() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x),'[]') from (
    select kind,title,body,starts_at from bs_private.guest_posts order by publish_at desc limit 12
  ) x
$$;

create function public.bs_guest_catalogue() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'play',bs_private.enabled('play'),
    'game_rooms',bs_private.enabled('play') and bs_private.enabled('game_rooms'),
    'online_chess',bs_private.enabled('online_chess'),
    'games',coalesce((select jsonb_agg(jsonb_build_object(
      'game',g.game,'title',g.title,'minimum',g.minimum,'maximum',g.maximum,'adult_only',g.adult_only
    ) order by g.title) from bs_private.activity_games g
    where g.enabled and bs_private.enabled('play') and bs_private.enabled('game_rooms')),'[]'::jsonb),
    'posts',coalesce((select jsonb_agg(x) from (
      select kind,title,left(body,360) as summary,starts_at,exhibition
      from (
        select p.*,row_number() over(partition by kind,exhibition order by starts_at asc nulls last,publish_at desc) position
        from bs_private.guest_posts p
      ) recent where position<=12
      order by starts_at asc nulls last,publish_at desc
    ) x),'[]'::jsonb),
    'shop',coalesce((select jsonb_agg(y) from (
      select * from bs_private.guest_shop order by collection_label nulls last,label,id limit 160
    ) y),'[]'::jsonb),
    'ranks',coalesce((select jsonb_agg(jsonb_build_object('slot',slot,'label',label,'level',level) order by level)
      from bs_private.ranks where slot in ('origin','explorer','creator','architect','visionary','infinite')),'[]'::jsonb),
    'music',coalesce((select jsonb_agg(x) from (
      select r.title as lounge,t.title,t.artist,t.path
      from bs_private.tracks t join bs_private.beats_queue q on q.track=t.id
      join bs_private.beats_lounges l on l.room=q.room
      join bs_private.voice_room_drafts r on r.id=l.room
      where l.enabled and r.visibility='public' and not r.archived and bs_private.guest_music_access(t.path)
      order by r.title,q.position limit 32
    ) x),'[]'::jsonb)
  )
$$;

create function public.bs_guest_art(slot_name text) returns text
language sql stable security definer set search_path='' as $$
  select a.png from public.bs_art a where a.slot=slot_name and a.active and (
    a.slot in ('origin','explorer','creator','architect','visionary','infinite') or exists (
      select from bs_private.guest_shop s where a.slot='item-'||s.id or a.slot='collection-'||s.collection||'-banner'
    )
  )
$$;
revoke all on function public.bs_guest_catalogue(),public.bs_guest_art(text) from public,anon,authenticated;
grant execute on function public.bs_guest_catalogue(),public.bs_guest_art(text) to anon,authenticated;

create function public.bs_guest_publish(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare target uuid; enabled boolean;
begin
  if auth.uid() is null or not bs_private.active_member() or not public.bs_is_leader() then
    raise exception 'Access denied';
  end if;
  if action='exhibitions' then
    return (select coalesce(jsonb_agg(x),'[]'::jsonb) from (
      select id,title,guest_exhibition from public.bs_posts
      where featured and not restricted and not removed and not directed and parent_id is null
        and kind in ('project','announcement') order by publish_at desc limit 50
    ) x);
  end if;
  target:=(p->>'id')::uuid;
  enabled:=coalesce((p->>'enabled')::boolean,false);
  if action='exhibition' then
    update public.bs_posts set guest_exhibition=enabled
    where id=target and featured and not restricted and not removed and not directed and parent_id is null
      and kind in ('project','announcement');
  elsif action='music' then
    update bs_private.tracks set guest_listening=enabled
    where id=target and beats_license is not null and beats_seconds is not null;
  else raise exception 'Unknown guest publishing action';
  end if;
  if not found then raise exception 'Preview unavailable'; end if;
  perform bs_private.audit_event('guest.'||action,target::text,jsonb_build_object('enabled',enabled));
  return 'true'::jsonb;
end
$$;
revoke all on function public.bs_guest_publish(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_guest_publish(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
