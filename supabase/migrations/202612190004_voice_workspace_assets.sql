begin;
-- Extend the existing founder asset library and voice responses without changing room admission.
alter table public.bs_art drop constraint bs_art_slot_check,
 add constraint bs_art_slot_check check(slot in ('logo','favicon','bits','origin','explorer','creator','architect','visionary','infinite',
 'cube','prism','robot','knight','ghost','cat','hood','astronaut','coder','animator','chess','stack','three','radio','podcast','pairs','switchboard',
 'award-daily','award-lesson','award-tutorial','award-streak','award-mission','award-game','award-competition','award-puzzle','award-practice','award-milestone',
 'event','announcement','season','banner','frame','badge','theme','border','title','lesson','portrait','name')
 or slot ~ '^department-[a-z][a-z0-9-]{1,31}$'
 or slot ~ '^(item|lesson|milestone|event|announcement|track)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 or slot = 'voice-default'
 or slot ~ '^voice-(icon|banner)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
 or slot ~ '^collection-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-(avatar|banner|decoration|effect|sticker|companion|collectible|theme)$');
create or replace function public.bs_asset_slots() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not public.bs_is_leader() then raise exception 'Access denied'; end if;
 return (select coalesce(jsonb_agg(x order by x.category,x.label),'[]') from (
  select 'Individual shop items' category,'item-'||id slot,label||' · '||slot||' · '||left(id::text,6) label from bs_private.shop
  union all select 'Lessons','lesson-'||id,title||' · '||department from bs_private.lessons
  union all select 'Milestones','milestone-'||id,title from bs_private.milestones
  union all select 'Events and announcements',kind||'-'||id,title||' · '||kind from public.bs_posts where kind in ('event','announcement') and not removed
  union all select 'Radio and podcasts','track-'||id,title||' · '||artist from bs_private.tracks
  union all select 'New department icons','department-'||slug,name from bs_private.spaces where slug like 'space-%'
  union all select 'Voice room artwork','voice-icon-'||id,title||' · Room icon' from bs_private.voice_room_drafts where not archived
  union all select 'Voice room artwork','voice-banner-'||id,title||' · Room banner' from bs_private.voice_room_drafts where not archived
  union all select 'Collection artwork','collection-'||c.id||'-'||k,c.label||' · '||k
    from bs_private.shop_collections c cross join unnest(bs_private.collection_art_kinds()) k
    where bs_private.enabled('shop_collections') and bs_private.enabled('culture_shop')
 ) x);
end $$;
create or replace function bs_private.art_access(dest text) returns boolean language sql stable security definer set search_path='' as $$
 select case
 when dest='voice-default' then bs_private.room_directory_access()
 when dest ~ '^voice-(icon|banner)-' then exists(
   select from bs_private.voice_room_drafts room
   where dest in ('voice-icon-'||room.id,'voice-banner-'||room.id) and bs_private.room_allowed(room.id))
 when split_part(dest,'-',1)='collection' then bs_private.enabled('shop_collections') and bs_private.enabled('culture_shop') and bs_private.enabled('shop')
  and exists(select from bs_private.shop_collections g left join bs_private.collection_culture c on c.collection=g.id
    where g.id::text=substring(dest from 12 for 36) and g.published
    and (c.rights is distinct from 'licensed' or c.permission_until>now()))
 when split_part(dest,'-',1)='item' then bs_private.enabled('shop') and exists(select from bs_private.shop s where 'item-'||s.id=dest and
    (bs_private.in_stock(s) or exists(select from bs_private.inventory i where i.item=s.id and (i.member=auth.uid() or
      (i.equipped and exists(select from public.bs_members m where m.id=i.member and m.discoverable and not m.suspended and bs_private.allowed(m.id)))))))
 when split_part(dest,'-',1)='lesson' then bs_private.enabled('learning') and (dest='lesson' or exists(select from bs_private.lessons l where 'lesson-'||l.id=dest and l.published<=now()))
 when split_part(dest,'-',1)='milestone' then bs_private.enabled('missions') and exists(select from bs_private.milestones m where 'milestone-'||m.id=dest and m.starts<=now() and (m.ends is null or m.ends>now()))
 when split_part(dest,'-',1)='track' then exists(select from bs_private.tracks t where 'track-'||t.id=dest and bs_private.radio_access(t.path))
 when split_part(dest,'-',1) in ('event','announcement') then bs_private.enabled(split_part(dest,'-',1)) and (dest in ('event','announcement') or
  exists(select from public.bs_posts b where b.kind||'-'||b.id=dest and bs_private.visible_post(b.id)))
 else true end
$$;
create or replace function bs_private.room_people(target uuid, include_seats boolean) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'seat',case when include_seats then r.seat end,
    'id',case when visible or include_seats then m.id end,
    'handle',case when visible or include_seats then m.username end,
    'name',case when visible then m.display_name end,
    'avatar',case when visible then m.avatar end,
    'muted',r.muted,
    'photo',case when visible and bs_private.enabled('media') then
      (select x.id from bs_private.media x where x.owner=m.id and x.approved and x.slot='avatar' limit 1) end,
    'title',case when visible and bs_private.enabled('shop') then
      (select s.label from bs_private.inventory i join bs_private.shop s on s.id=i.item
       where i.member=m.id and i.equipped and s.slot='title' order by s.id limit 1) end,
    'art',case when visible and bs_private.enabled('shop') then
      (select jsonb_object_agg(s.slot,'item-'||s.id) from bs_private.inventory i
       join bs_private.shop s on s.id=i.item where i.member=m.id and i.equipped and s.slot in ('portrait','decoration')) end
  )) order by r.seat),'[]')
 from bs_private.room_presence r join public.bs_members m on m.id=r.member
 cross join lateral (select m.discoverable or m.id=auth.uid() as visible) v
 where r.room=target and r.expires>now() and bs_private.voice_eligible(m.id) and bs_private.allowed(m.id)
$$;
revoke all on function bs_private.room_people(uuid,boolean) from public,anon,authenticated;

create or replace function public.bs_voice_faces(session_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_agg(jsonb_build_object(
   'own',m.id=auth.uid(),'id',m.id,'handle',m.username,'name',m.display_name,'avatar',m.avatar,
   'photo',case when bs_private.enabled('media') then
     (select x.id from bs_private.media x where x.owner=m.id and x.approved and x.slot='avatar' limit 1) end,
   'title',case when bs_private.enabled('shop') then
     (select s.label from bs_private.inventory i join bs_private.shop s on s.id=i.item
      where i.member=m.id and i.equipped and s.slot='title' order by s.id limit 1) end,
   'art',case when bs_private.enabled('shop') then
     (select jsonb_object_agg(s.slot,'item-'||s.id) from bs_private.inventory i
      join bs_private.shop s on s.id=i.item where i.member=m.id and i.equipped
      and s.slot in ('portrait','decoration')) end))
 from bs_private.voice_sessions c join public.bs_members m on m.id in (c.caller,c.callee)
 where c.id=session_id and bs_private.voice_can_signal('voice:'||c.id)
   and (m.discoverable or m.id=auth.uid())
$$;
revoke all on function public.bs_voice_faces(uuid) from public,anon,authenticated;
grant execute on function public.bs_voice_faces(uuid) to authenticated;

notify pgrst,'reload schema';
commit;
