begin;
alter table bs_private.room_presence add column muted boolean not null default true;
alter table bs_private.voice_limits add column room_grace int not null default 24 check(room_grace between 15 and 90);
-- Retain only short-lived operation IDs so retries cannot resurrect a departed seat.
create table bs_private.room_departures(
 member uuid references public.bs_members(id) on delete cascade,
 seat uuid not null, retired timestamptz not null default now(), primary key(member,seat)
);
create index room_retired on bs_private.room_departures(retired);
alter table bs_private.room_departures enable row level security;
revoke all on bs_private.room_departures from public,anon,authenticated;

create function bs_private.room_directory_access() returns boolean
language sql stable security definer set search_path='' as $$
 select bs_private.enabled('voice_rooms') and bs_private.enabled('chat') and bs_private.voice_eligible(auth.uid())
$$;
revoke all on function bs_private.room_directory_access() from public,anon;
grant execute on function bs_private.room_directory_access() to authenticated;
create policy room_directory_read on realtime.messages for select to authenticated
 using(extension='broadcast' and (select realtime.topic())='room-directory' and (select bs_private.room_directory_access()));

create function bs_private.room_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
   insert into bs_private.room_departures(member,seat) select old.member,old.seat
    where exists(select from public.bs_members where id=old.member) on conflict do nothing;
 end if;
 -- A wake-up only. The filtered RPC is the sole source of membership data.
 if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
   begin
     perform realtime.send('{}'::jsonb,'refresh','room-directory',true);
   exception when others then
     raise warning 'Room refresh unavailable, clients will poll';
   end;
 end if;
 return null;
end $$;
revoke all on function bs_private.room_changed() from public,anon,authenticated;
create trigger room_changes after insert or delete or update of muted on bs_private.room_presence
 for each row execute function bs_private.room_changed();

create function bs_private.room_people(target uuid, include_seats boolean) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'seat',case when include_seats then r.seat end,
    'id',case when visible or include_seats then m.id end,
    'handle',case when visible or include_seats then m.username end,
    'name',case when visible then m.display_name end,
    'avatar',case when visible then m.avatar end,
    'muted',r.muted,
    'art',case when visible and bs_private.enabled('shop') then
      (select jsonb_object_agg(s.slot,'item-'||s.id) from bs_private.inventory i
       join bs_private.shop s on s.id=i.item where i.member=m.id and i.equipped and s.slot in ('portrait','decoration')) end
  )) order by r.seat),'[]')
 from bs_private.room_presence r join public.bs_members m on m.id=r.member
 cross join lateral (select m.discoverable or m.id=auth.uid() as visible) v
 where r.room=target and r.expires>now() and bs_private.voice_eligible(m.id) and bs_private.allowed(m.id)
$$;
revoke all on function bs_private.room_people(uuid,boolean) from public,anon,authenticated;

create or replace function public.bs_lounge(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();
 target uuid:=(p->>'room')::uuid;
 token uuid:=(p->>'seat')::uuid;
 previous uuid:=(p->>'previous')::uuid;
 current_seat bs_private.room_presence;
 seats int;
 grace int;
begin
 if me is null then raise exception 'Sign in first'; end if;
 if action='list' then
   perform bs_private.require_feature('voice_rooms');
   if not bs_private.room_directory_access() then raise exception 'Voice unavailable'; end if;
   return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,
    'locked',locked,'capacity',least(4,capacity),'count',jsonb_array_length(people),'people',people) order by locked,title),'[]')
    from (select id,title,capacity,false as locked,bs_private.room_people(id,false) people
     from bs_private.voice_room_drafts where bs_private.room_allowed(id)
     union all
     select r.id,r.title,r.capacity,true,'[]'::jsonb
       from bs_private.voice_room_drafts r join bs_private.spaces d on d.slug=r.department
       join public.bs_members m on m.id=me and d.name=any(m.spaces)
       where r.visibility='department' and not r.archived) rooms);
 end if;
 if action not in ('join','sync','leave') then raise exception 'Unknown room request'; end if;
 perform pg_advisory_xact_lock(hashtext('bs.lounge.admission'));
 delete from bs_private.room_presence where expires<=now() or not bs_private.voice_eligible(member)
   or not exists(select from bs_private.voice_room_drafts where id=room and visibility='public' and not archived);
 delete from bs_private.room_departures where retired<now()-interval '2 minutes';
 if action='leave' then
   delete from bs_private.room_presence where member=me and seat=token;
   return 'true';
 end if;
 if not bs_private.room_allowed(target) then raise exception 'Room unavailable'; end if;
 select room_grace into grace from bs_private.voice_limits where singleton;
 select * into current_seat from bs_private.room_presence where member=me;
 if action='join' then
   if p->>'consent' is distinct from 'true' then raise exception 'Consent required'; end if;
   token:=coalesce(token,gen_random_uuid());
   if exists(select from bs_private.room_departures where member=me and seat=token) then raise exception 'Room session expired'; end if;
   if current_seat.seat is distinct from token then
     if current_seat.seat is not null and current_seat.seat is distinct from previous then
       raise exception 'Already connected on another device';
     end if;
     if (select count(*) from bs_private.room_departures where member=me and retired>now()-interval '1 minute')>=30
       then raise exception 'Too many joins. Try again shortly'; end if;
     select least(4,capacity) into seats from bs_private.voice_room_drafts
       where id=target and visibility='public' and not archived for update;
     if seats is null then raise exception 'Room unavailable'; end if;
     if (select count(*) from bs_private.room_presence where room=target and member<>me)>=seats
       then raise exception 'Room full'; end if;
     delete from bs_private.room_presence where member=me;
     insert into bs_private.room_presence(member,room,seat,expires)
       values(me,target,token,now()+make_interval(secs=>grace));
   end if;
 end if;
 update bs_private.room_presence set expires=now()+make_interval(secs=>grace)
   where member=me and seat=token and room=target;
 if not found then raise exception 'Room session expired'; end if;
 update bs_private.room_presence set muted=(p->>'muted')::boolean where member=me
   and p->>'muted' is not null and muted is distinct from (p->>'muted')::boolean;
 return jsonb_build_object('seat',token,'grace',grace,'people',bs_private.room_people(target,true));
end $$;
create function public.bs_voice_faces(session_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_agg(jsonb_build_object(
   'own',m.id=auth.uid(),'name',m.display_name,'avatar',m.avatar,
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

-- Idle projects without Cron also reclaim expired leases on the next write.
do $$
begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('bs-room-expiry','* * * * *',
     $job$delete from bs_private.room_presence where expires<=now();
          delete from bs_private.room_departures where retired<now()-interval '2 minutes';$job$);
 end if;
end $$;
commit;
