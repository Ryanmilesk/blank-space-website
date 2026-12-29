-- Operator assets remain private drafts until independent founder review and explicit publication.
create table bs_private.control_assets(
 id uuid primary key default gen_random_uuid(),owner uuid not null references public.bs_members on delete cascade,epoch bigint not null,
 kind text not null check(kind in ('shop','track','playlist')),revision int not null default 1,status text not null default 'draft' check(status in ('draft','review','approved','rejected','published')),
 payload jsonb not null,png text,reviewer uuid,reviewed_revision int,published_id uuid,created timestamptz not null default now(),changed timestamptz not null default now()
);
create table bs_private.control_uploads(
 id uuid primary key default gen_random_uuid(),owner uuid not null,session_id uuid not null,epoch bigint not null,
 path text unique not null default gen_random_uuid()::text||'.mp3',expected_bytes bigint not null check(expected_bytes between 1 and 20971520),
 asset uuid references bs_private.control_assets,discarding boolean not null default false,expires timestamptz not null default now()+interval '15 minutes'
);
create table bs_private.control_review_leases(actor uuid,session_id uuid,asset uuid references bs_private.control_assets,revision int not null,epoch bigint not null,expires timestamptz not null,primary key(actor,session_id,asset));
alter table bs_private.control_assets enable row level security;
alter table bs_private.control_uploads enable row level security;
alter table bs_private.control_review_leases enable row level security;
revoke all on bs_private.control_assets,bs_private.control_uploads,bs_private.control_review_leases from public,anon,authenticated;
create function bs_private.control_png(p text) returns boolean language sql immutable set search_path='' as $$
 select p is not null and length(p) between 60 and 524288 and p~'^[A-Za-z0-9+/]+=*[[:space:]]*$'
 and substring(decode(p,'base64') from 1 for 16)=decode('89504e470d0a1a0a0000000d49484452','hex')
 and substring(decode(p,'base64') from 17 for 8)=decode('0000020000000200','hex')
 and right(encode(decode(p,'base64'),'hex'),24)='0000000049454e44ae426082'
$$;
create function bs_private.control_audio_space(extra bigint default 0) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select
  coalesce((select sum(coalesce((o.metadata->>'size')::bigint,0)) from storage.objects o where o.bucket_id='bs-radio' and not exists(select from bs_private.control_uploads u where u.path=o.name and u.asset is null and u.expires>now())),0)
  +coalesce((select count(*)*20971520 from bs_private.control_uploads where asset is null and expires>now()),0)+extra<=quota_mib::bigint*1048576
  from bs_private.beats_limits where singleton),false)
$$;
create function bs_private.control_upload_allowed(file_name text) returns boolean language plpgsql security definer set search_path='' as $$
declare e bigint;
begin
 e:=bs_private.control_guard();return exists(select from bs_private.control_uploads where owner=auth.uid() and epoch=e and session_id::text=auth.jwt()->>'session_id' and path=file_name and expires>now() and asset is null and not discarding);
exception when others then return false;
end $$;
create policy control_audio_insert on storage.objects for insert to authenticated with check(bucket_id='bs-radio' and bs_private.control_upload_allowed(name));
-- No UPDATE/upsert or broad delete permission is granted to operators.
create function bs_private.control_asset_valid(k text,p jsonb,picture text) returns jsonb language plpgsql set search_path='' as $$
declare normalized jsonb;starts timestamptz;ends timestamptz;bytes bigint;
begin
 if k='shop' then
  if length(trim(p->>'label')) not between 2 and 40 or p->>'label' is null or p->>'slot' not in ('portrait','banner','badge','border','theme','title','name','decoration','effect','sticker','companion','collectible') or p->>'slot' is null
   or p->>'rarity' not in ('Common','Rare','Epic','Legendary') or p->>'rarity' is null or (p->>'price')::int not between 1 and 100000 or p->>'price' is null or length(coalesce(p->>'description',''))>300 or not bs_private.control_png(picture) then raise exception 'CC_INVALID';end if;
  starts:=coalesce(nullif(p->>'opens','')::timestamptz,now());ends:=nullif(p->>'closes','')::timestamptz;
  if ends is not null and ends<=starts then raise exception 'CC_INVALID';end if;
  normalized:=jsonb_build_object('label',trim(p->>'label'),'slot',p->>'slot','rarity',p->>'rarity','price',(p->>'price')::int,'description',coalesce(p->>'description',''),'opens',starts,'closes',ends);
 elsif k='track' then
  if length(trim(p->>'title')) not between 1 and 100 or p->>'title' is null or length(trim(p->>'artist')) not between 1 and 80 or p->>'artist' is null
   or (p->>'seconds')::double precision not between 2 and 1200 or p->>'seconds' is null or p->>'path' is null then raise exception 'CC_INVALID';end if;
  select (metadata->>'size')::bigint into bytes from storage.objects where bucket_id='bs-radio' and name=p->>'path' and metadata->>'mimetype'='audio/mpeg';
  if bytes is null or bytes not between 1 and 20971520 or (picture is not null and not bs_private.control_png(picture)) then raise exception 'CC_INVALID';end if;
  normalized:=jsonb_build_object('title',trim(p->>'title'),'artist',trim(p->>'artist'),'seconds',(p->>'seconds')::double precision,'path',p->>'path','bytes',bytes);
 elsif k='playlist' then
  if not exists(select from bs_private.beats_lounges l join bs_private.voice_room_drafts r on r.id=l.room where l.room=(p->>'room')::uuid and not r.archived)
   or jsonb_typeof(p->'queue') is distinct from 'array' or jsonb_typeof(p->'enabled') is distinct from 'boolean' then raise exception 'CC_INVALID';end if;
  if jsonb_array_length(p->'queue')>32 or ((p->>'enabled')::boolean and jsonb_array_length(p->'queue')=0)
   or (select count(distinct x) from jsonb_array_elements_text(p->'queue') x)<>jsonb_array_length(p->'queue')
   or exists(select from jsonb_array_elements_text(p->'queue') x where not exists(select from bs_private.tracks t where t.id=x::uuid and t.beats_license is not null and t.beats_seconds is not null)) then raise exception 'CC_INVALID';end if;
  return jsonb_build_object('room',(p->>'room')::uuid,'queue',p->'queue','enabled',(p->>'enabled')::boolean);
 else raise exception 'CC_INVALID';end if;
 if p->>'rights' not in ('original','licensed') or p->>'rights' is null or length(trim(p->>'source')) not between 3 and 350 or p->>'source' is null
   or length(trim(p->>'permission')) not between 8 and 600 or p->>'permission' is null or p->'age_ok' is distinct from 'true'::jsonb then raise exception 'CC_INVALID';end if;
 return normalized||jsonb_build_object('rights',p->>'rights','source',trim(p->>'source'),'permission',trim(p->>'permission'),'age_ok',true);
end $$;
create function public.bs_control_studio(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare e bigint;item bs_private.control_assets;rid uuid;ticket bs_private.control_uploads;normalized jsonb;slot_name text;art_id uuid;why text:=trim(p->>'reason');bytes bigint;
begin
 e:=bs_private.control_guard();
 if action='index' then return jsonb_build_object('epoch',e,'drafts',(select coalesce(jsonb_agg(x order by changed desc),'[]') from (select id,kind,revision,status,payload,changed,published_id,epoch from bs_private.control_assets where owner=auth.uid() order by changed desc limit 40)x),
 'rooms',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'enabled',l.enabled,'queue',(select coalesce(jsonb_agg(q.track order by position),'[]') from bs_private.beats_queue q where q.room=r.id))),'[]') from bs_private.voice_room_drafts r join bs_private.beats_lounges l on l.room=r.id where not r.archived),
 'tracks',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'artist',artist,'path',path)),'[]') from bs_private.tracks where beats_license is not null),
 'unused_uploads',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'expires',expires)),'[]') from bs_private.control_uploads where owner=auth.uid() and epoch=e and asset is null),'quota_mib',(select quota_mib from bs_private.beats_limits where singleton),'stored_bytes',(select coalesce(sum((metadata->>'size')::bigint),0) from storage.objects where bucket_id='bs-radio'));
 end if;
 if (p->>'epoch')::bigint is distinct from e then raise exception 'CC_DENIED';end if;
 perform pg_advisory_xact_lock(hashtext('bs.lounge.admission'));
 if action='reserve_audio' then
  perform bs_private.rate_limit('control audio reserve','3 seconds');
  bytes:=(p->>'bytes')::bigint;
  if bytes is null or bytes not between 1 and 20971520 or not bs_private.control_audio_space(20971520) then raise exception 'CC_QUOTA';end if;
  insert into bs_private.control_uploads(owner,session_id,epoch,expected_bytes) values(auth.uid(),(auth.jwt()->>'session_id')::uuid,e,bytes) returning * into ticket;
  perform bs_private.audit_event('control.audio.reserve',ticket.id::text,'{}');return jsonb_build_object('ticket',ticket.id,'path',ticket.path);
 elsif action='discard_audio' then
  select * into ticket from bs_private.control_uploads where id=(p->>'ticket')::uuid and owner=auth.uid() and epoch=e and asset is null for update;
  if not found or exists(select from bs_private.tracks where path=ticket.path) then raise exception 'CC_DENIED';end if;
  update bs_private.control_uploads set discarding=true where id=ticket.id;return jsonb_build_object('path',ticket.path);
 elsif action='discard_finish' then
  delete from bs_private.control_uploads u where u.id=(p->>'ticket')::uuid and u.owner=auth.uid() and u.epoch=e and u.asset is null and u.discarding and not exists(select from storage.objects o where o.bucket_id='bs-radio' and o.name=u.path);
  if not found then raise exception 'CC_DENIED';end if;return 'true';
 elsif action='audio_track_preview' then
  select path into slot_name from bs_private.tracks where id=(p->>'track')::uuid and beats_license is not null;
  if not found then raise exception 'CC_DENIED';end if;
  perform bs_private.rate_limit('control audio preview','3 seconds');perform bs_private.audit_event('control.audio.library.preview',p->>'track','{}');return jsonb_build_object('path',slot_name);
 elsif action='save' then
  perform bs_private.rate_limit('control studio save','1 second');
  if p->>'id' is not null then
   select * into item from bs_private.control_assets where id=(p->>'id')::uuid and owner=auth.uid() for update;
   if not found or item.status='published' or item.revision is distinct from (p->>'revision')::int then raise exception 'CC_CONFLICT';end if;
  end if;
  normalized:=bs_private.control_asset_valid(p->>'kind',p->'payload',p->>'png');
  if p->>'kind'='track' then
   select * into ticket from bs_private.control_uploads where path=normalized->>'path' and owner=auth.uid() and epoch=e for update;
   if not found or ticket.discarding or (ticket.asset is not null and ticket.asset is distinct from item.id) or (ticket.asset is null and (ticket.expires<=now() or ticket.session_id::text is distinct from auth.jwt()->>'session_id'))
    or ticket.expected_bytes<>(normalized->>'bytes')::bigint then raise exception 'CC_DENIED';end if;
  end if;
  if item.id is null then insert into bs_private.control_assets(owner,epoch,kind,payload,png) values(auth.uid(),e,p->>'kind',normalized,p->>'png') returning id into rid;
  else update bs_private.control_assets set epoch=e,kind=p->>'kind',payload=normalized,png=p->>'png',revision=revision+1,status='draft',reviewer=null,reviewed_revision=null,changed=now() where id=item.id returning id into rid;end if;
  if ticket.id is not null then update bs_private.control_uploads set asset=rid where id=ticket.id;end if;
  perform bs_private.audit_event('control.studio.save',rid::text,jsonb_build_object('kind',p->>'kind'));return to_jsonb(rid);
 end if;
 select * into item from bs_private.control_assets where id=(p->>'id')::uuid and owner=auth.uid() and epoch=e for update;
 if not found then raise exception 'CC_DENIED';end if;
 if action='audio_preview' then
  if item.kind<>'track' then raise exception 'CC_INVALID';end if;
  perform bs_private.rate_limit('control audio preview','3 seconds');
  perform bs_private.audit_event('control.audio.preview',item.id::text,'{}');return jsonb_build_object('path',item.payload->>'path');
 elsif action='open' then return jsonb_build_object('id',item.id,'revision',item.revision,'status',item.status,'kind',item.kind,'payload',item.payload,'png',item.png);
 elsif action='submit_review' then
  if item.status not in ('draft','rejected') or item.revision is distinct from (p->>'revision')::int then raise exception 'CC_CONFLICT';end if;
  update bs_private.control_assets set status='review',changed=now() where id=item.id;
 elsif action='publish' then
  if item.status<>'approved' or item.revision is distinct from (p->>'revision')::int or item.reviewed_revision<>item.revision or item.reviewer=auth.uid()
   or not exists(select from bs_private.admins where id=item.reviewer and is_leader) then raise exception 'CC_REVIEW_REQUIRED';end if;
  normalized:=bs_private.control_asset_valid(item.kind,item.payload,item.png);
  if item.kind='shop' then
   insert into bs_private.shop(label,slot,design,rarity,price,description,opens,closes)
    values(normalized->>'label',normalized->>'slot','silver',normalized->>'rarity',(normalized->>'price')::int,normalized->>'description',(normalized->>'opens')::timestamptz,(normalized->>'closes')::timestamptz) returning id into rid;
   slot_name:='item-'||rid;
  elsif item.kind='track' then
   if not bs_private.control_audio_space() then raise exception 'CC_QUOTA';end if;
   insert into bs_private.tracks(title,artist,path,starts,beats_license,beats_seconds,beats_bytes)
    values(normalized->>'title',normalized->>'artist',normalized->>'path','infinity',(normalized->>'source')||E'\n'||(normalized->>'permission'),(normalized->>'seconds')::double precision,(normalized->>'bytes')::bigint) returning id into rid;
   slot_name:='track-'||rid;
  else
   rid:=(normalized->>'room')::uuid;
   delete from bs_private.beats_queue where room=rid;
   insert into bs_private.beats_queue(room,track,position) select rid,value::uuid,n from jsonb_array_elements_text(normalized->'queue') with ordinality x(value,n);
   update bs_private.beats_lounges set enabled=(normalized->>'enabled')::boolean,epoch=now() where room=rid;
  end if;
  if item.png is not null then insert into public.bs_art(slot,png,active) values(slot_name,item.png,true) returning id into art_id;end if;
  update bs_private.control_assets set status='published',published_id=rid,changed=now() where id=item.id;
 else raise exception 'CC_DENIED';end if;
 perform bs_private.audit_event('control.studio.'||action,item.id::text,jsonb_build_object('kind',item.kind));return jsonb_build_object('published_id',rid);
end $$;
create function public.bs_control_studio_review(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare item bs_private.control_assets;why text:=trim(p->>'reason');
begin
 if not public.bs_is_leader() then raise exception 'CC_DENIED';end if;
 if not bs_private.control_fresh_mfa() then raise exception 'CC_MFA_REQUIRED';end if;
 if action='index' then return coalesce((select jsonb_agg(x order by changed) from (select id,kind,revision,changed,status from bs_private.control_assets where status='review' limit 40)x),'[]');end if;
 if why is null or length(why) not between 8 and 200 then raise exception 'CC_INVALID';end if;
 select * into item from bs_private.control_assets where id=(p->>'id')::uuid for update;
 if not found or item.owner=auth.uid() or item.status<>'review' or item.revision is distinct from (p->>'revision')::int then raise exception 'CC_DENIED';end if;
 if not exists(select from bs_private.control_operator where active and member=item.owner and epoch=item.epoch) then raise exception 'CC_DENIED';end if;
 if action='audio_preview' then
  if item.kind<>'track' or not exists(select from bs_private.control_review_leases where actor=auth.uid() and session_id::text=auth.jwt()->>'session_id' and asset=item.id and revision=item.revision and epoch=item.epoch and expires>now()) then raise exception 'CC_DENIED';end if;
  perform bs_private.audit_event('control.audio.review.preview',item.id::text,'{}');return jsonb_build_object('path',item.payload->>'path');
 elsif action='open' then
  insert into bs_private.control_review_leases(actor,session_id,asset,revision,epoch,expires) values(auth.uid(),(auth.jwt()->>'session_id')::uuid,item.id,item.revision,item.epoch,now()+interval '10 minutes') on conflict(actor,session_id,asset) do update set expires=excluded.expires,revision=excluded.revision,epoch=excluded.epoch;
  perform bs_private.audit_event('control.studio.review.read',item.id::text,jsonb_build_object('reason',why));
  return jsonb_build_object('id',item.id,'kind',item.kind,'revision',item.revision,'payload',item.payload,'png',item.png);
 elsif action in ('approve','reject') then
  if not exists(select from bs_private.control_review_leases where actor=auth.uid() and session_id::text=auth.jwt()->>'session_id' and asset=item.id and revision=item.revision and epoch=item.epoch and expires>now()) or (action='approve' and (p->'rights_confirmed' is distinct from 'true'::jsonb or p->'age_confirmed' is distinct from 'true'::jsonb)) then raise exception 'CC_REVIEW_REQUIRED';end if;
  update bs_private.control_assets set status=case when action='approve' then 'approved' else 'rejected' end,reviewer=auth.uid(),reviewed_revision=revision,changed=now() where id=item.id;
 else raise exception 'CC_DENIED';end if;
 perform bs_private.audit_event('control.studio.review.'||action,item.id::text,jsonb_build_object('reason',why));return 'true';
end $$;
revoke all on function bs_private.control_png(text),bs_private.control_audio_space(bigint),bs_private.control_asset_valid(text,jsonb,text) from public,anon,authenticated;
revoke all on function bs_private.control_upload_allowed(text) from public,anon;
grant execute on function bs_private.control_upload_allowed(text) to authenticated;
revoke all on function public.bs_control_studio(text,jsonb),public.bs_control_studio_review(text,jsonb) from public,anon;
grant execute on function public.bs_control_studio(text,jsonb),public.bs_control_studio_review(text,jsonb) to authenticated;
