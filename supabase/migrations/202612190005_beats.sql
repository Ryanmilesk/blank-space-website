begin;
create table bs_private.beats_lounges (
  room uuid primary key references bs_private.voice_room_drafts on delete cascade,
  mode text not null check (mode in ('social','music')),
  enabled boolean not null default false,
  epoch timestamptz not null default now()
);
alter table bs_private.tracks
  add column beats_license text check(length(beats_license) between 8 and 1000),
  add column beats_seconds double precision check(beats_seconds between 2 and 1200),
  add column beats_bytes bigint check(beats_bytes between 1 and 20971520);
create table bs_private.beats_queue (
  room uuid references bs_private.beats_lounges on delete cascade,
  track uuid references bs_private.tracks,
  position integer not null check(position between 1 and 32),
  primary key(room,track),
  unique(room,position)
);
create index beats_queue_track on bs_private.beats_queue(track);
create table bs_private.beats_limits (
 singleton boolean primary key default true check(singleton),
 quota_mib integer not null default 64 check(quota_mib between 1 and 128)
);
insert into bs_private.beats_limits default values;
alter table bs_private.beats_lounges enable row level security;
alter table bs_private.beats_queue enable row level security;
alter table bs_private.beats_limits enable row level security;
revoke all on bs_private.beats_lounges,bs_private.beats_queue,bs_private.beats_limits from public,anon,authenticated;
with room as (
  insert into bs_private.voice_room_drafts(title,visibility,capacity)
  values ('Lo-fi Café','public',4) returning id
)
insert into bs_private.beats_lounges(room,mode) select id,'social' from room;
create or replace function bs_private.room_allowed(target uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select bs_private.enabled('voice_rooms') and bs_private.enabled('chat')
  and bs_private.voice_eligible(auth.uid())
  and exists(select from bs_private.voice_room_drafts where id=target and visibility='public' and not archived)
  and not exists(select from bs_private.beats_lounges l where l.room=target
    and (not l.enabled or not exists(select from bs_private.beats_queue q where q.room=l.room)))
  and not exists(select from bs_private.room_presence where room=target and expires>now()
    and not bs_private.allowed(member))
$$;
revoke all on function bs_private.room_allowed(uuid) from public,anon,authenticated;

create or replace function bs_private.room_signal(topic text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from bs_private.room_presence a join bs_private.room_presence b on a.room=b.room
  where a.seat<b.seat and topic='lounge:'||a.seat||':'||b.seat
    and auth.uid() in (a.member,b.member) and least(a.expires,b.expires)>now()
    and bs_private.room_allowed(a.room)
    and not exists(select from bs_private.beats_lounges l where l.room=a.room and l.mode='music')
    and bs_private.voice_eligible(a.member) and bs_private.voice_eligible(b.member))
$$;
revoke all on function bs_private.room_signal(text) from public,anon,authenticated;
grant execute on function bs_private.room_signal(text) to authenticated;

-- Keep the original membership operations and add optional music metadata.
alter function public.bs_lounge(text,jsonb) set schema bs_private;
revoke execute on function bs_private.bs_lounge(text,jsonb) from public,anon,authenticated;
create function public.bs_lounge(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; music_mode text;
begin
  result:=bs_private.bs_lounge(action,p);
  if action='list' then
    return (select coalesce(jsonb_agg(r || case when l.mode is null then '{}'::jsonb else jsonb_build_object('music',l.mode) end order by n),'[]')
      from jsonb_array_elements(result) with ordinality x(r,n)
      left join bs_private.beats_lounges l on l.room=(r->>'id')::uuid and l.enabled);
  elsif action in ('join','sync') then
    select mode into music_mode from bs_private.beats_lounges where room=(p->>'room')::uuid;
    if music_mode is not null then
      if action='join' and coalesce(p->>'mode','')<>music_mode then raise exception 'Music room changed. Refresh and rejoin'; end if;
      return result || jsonb_build_object('music',music_mode);
    end if;
  end if;
  return result;
end $$;
revoke all on function public.bs_lounge(text,jsonb) from public,anon;
grant execute on function public.bs_lounge(text,jsonb) to authenticated;

create function bs_private.beats_access(file_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from bs_private.beats_queue q
    join bs_private.tracks t on t.id=q.track
    join bs_private.room_presence s on s.room=q.room
    where t.path=file_name and t.beats_license is not null
      and s.member=auth.uid() and s.expires>now() and bs_private.room_allowed(q.room))
$$;
revoke all on function bs_private.beats_access(text) from public,anon;
grant execute on function bs_private.beats_access(text) to authenticated;
create policy beats_audio_read on storage.objects for select to authenticated
 using(bucket_id='bs-radio' and bs_private.beats_access(name));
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
 when split_part(dest,'-',1)='track' then exists(select from bs_private.tracks t where 'track-'||t.id=dest and (bs_private.radio_access(t.path) or bs_private.beats_access(t.path)))
 when split_part(dest,'-',1) in ('event','announcement') then bs_private.enabled(split_part(dest,'-',1)) and (dest in ('event','announcement') or
  exists(select from public.bs_posts b where b.kind||'-'||b.id=dest and bs_private.visible_post(b.id)))
 else true end
$$;

create function public.bs_beats(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 target uuid:=nullif(p->>'room','')::uuid;
 track_id uuid:=nullif(p->>'track','')::uuid;
 lounge bs_private.beats_lounges;
 used bigint;
 quota bigint;
 uploaded bigint;
 new_title text:=trim(p->>'title');
 new_artist text:=trim(p->>'artist');
 license text:=trim(p->>'license');
 new_path text:=p->>'path';
 queue jsonb:=p->'queue';
begin
 if action='snapshot' then
   select * into lounge from bs_private.beats_lounges where room=target and enabled;
   if not found or not bs_private.room_allowed(target) or not exists(
     select from bs_private.room_presence where room=target and member=me and seat=(p->>'seat')::uuid and expires>now()
   ) then raise exception 'Music lounge unavailable'; end if;
   return jsonb_build_object('epoch',lounge.epoch,'server_time',clock_timestamp(),'tracks',(
     select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'artist',t.artist,'path',t.path,'seconds',t.beats_seconds) order by q.position),'[]')
     from bs_private.beats_queue q join bs_private.tracks t on t.id=q.track where q.room=target
   ));
 end if;

 if me is null or not bs_private.active_member() or not public.bs_is_leader() then raise exception 'Access denied'; end if;
 if action<>'admin' then perform pg_advisory_xact_lock(hashtext('bs.lounge.admission')); end if;
 select quota_mib::bigint * 1048576 into quota from bs_private.beats_limits where singleton;
 select coalesce(sum(beats_bytes),0) into used from bs_private.tracks;
 if action='admin' then
   return jsonb_build_object('bytes',used,'quota_mib',quota/1048576,'tracks',(
     select coalesce(jsonb_agg(t order by t.title),'[]') from bs_private.tracks t where beats_license is not null
   ),'rooms',(
     select coalesce(jsonb_agg(x order by x.title),'[]') from (
       select l.*,r.title,(select coalesce(jsonb_agg(q.track order by q.position),'[]') from bs_private.beats_queue q where q.room=l.room) queue
       from bs_private.beats_lounges l join bs_private.voice_room_drafts r on r.id=l.room where not r.archived
     ) x
   ));
 elsif action='track' then
   if length(coalesce(new_title,'')) not between 1 and 100 or length(coalesce(new_artist,'')) not between 1 and 80
      or length(coalesce(license,'')) not between 8 and 1000 then raise exception 'Supply title, artist and documented streaming rights'; end if;
   if track_id is not null then
     update bs_private.tracks t set title=new_title, artist=new_artist, beats_license=license
     where t.id=track_id and t.beats_license is not null;
     if not found then raise exception 'Track unavailable'; end if;
   else
     if (p->>'seconds')::double precision is null then raise exception 'Track duration required'; end if;
     select (to_jsonb(o)->'metadata'->>'size')::bigint into uploaded from storage.objects o
       where o.bucket_id='bs-radio' and o.name=new_path;
     if uploaded is null or uploaded not between 1 and 20971520 then raise exception 'Upload an MP3 up to 20 MiB first'; end if;
     if used+uploaded>quota then raise exception 'Music library quota reached'; end if;
     insert into bs_private.tracks(title,artist,path,starts,beats_license,beats_seconds,beats_bytes)
       values(new_title,new_artist,new_path,'infinity',license,(p->>'seconds')::double precision,uploaded);
   end if;
 elsif action='quota' then
   if (p->>'mib')::bigint*1048576<used then raise exception 'Quota is below current usage'; end if;
   update bs_private.beats_limits set quota_mib=(p->>'mib')::int where singleton;
 elsif action='room' then
   if length(coalesce(new_title,'')) not between 1 and 80 or coalesce(p->>'mode','') not in ('social','music')
     or jsonb_typeof(queue) is distinct from 'array' then raise exception 'Invalid music lounge'; end if;
   if jsonb_array_length(queue)>32 or exists(
     select 1 from jsonb_array_elements_text(queue) item
     where not exists(select 1 from bs_private.tracks t where t.id=item::uuid and t.beats_seconds is not null and t.beats_license is not null)
   ) then raise exception 'Choose up to 32 approved tracks'; end if;
   if jsonb_array_length(queue)=0 and coalesce((p->>'enabled')::boolean,false) then raise exception 'Add approved tracks before enabling the lounge'; end if;
   if target is null then
     insert into bs_private.voice_room_drafts(title,visibility,capacity) values(new_title,'public',4) returning id into target;
     insert into bs_private.beats_lounges(room,mode) values(target,p->>'mode');
   else
     select l.* into lounge from bs_private.beats_lounges l join bs_private.voice_room_drafts r on r.id=l.room
       where l.room=target and not r.archived;
     if not found then raise exception 'Lounge unavailable'; end if;
     if lounge.mode<>p->>'mode' and exists(select from bs_private.room_presence s where s.room=target and s.expires>now())
       then raise exception 'Wait until the lounge is empty to change its audio mode'; end if;
     update bs_private.voice_room_drafts r set title=new_title where r.id=target;
   end if;
   if queue is distinct from (select coalesce(jsonb_agg(q.track order by q.position),'[]') from bs_private.beats_queue q where q.room=target) then
     delete from bs_private.beats_queue where room=target;
     insert into bs_private.beats_queue(room,track,position)
       select target,id::uuid,n from jsonb_array_elements_text(queue) with ordinality as items(id,n);
     update bs_private.beats_lounges set epoch=now() where room=target;
   end if;
   update bs_private.beats_lounges set mode=p->>'mode',enabled=coalesce((p->>'enabled')::boolean,false) where room=target;
 else raise exception 'Unknown music action';
 end if;
 perform bs_private.audit_event('beats.'||action,coalesce(target::text,track_id::text,'library'),'{}');
 if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
   perform realtime.send('{}'::jsonb,'beats','room-directory',true);
 end if;
 return 'true';
end $$;
revoke all on function public.bs_beats(text,jsonb) from public,anon;
grant execute on function public.bs_beats(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
