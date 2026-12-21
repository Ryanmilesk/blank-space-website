do $$
declare rule text;
begin
 select pg_get_expr(conbin,conrelid) into strict rule from pg_constraint where conrelid='public.bs_features'::regclass and conname='bs_features_kind_check';
 alter table public.bs_features drop constraint bs_features_kind_check;
 execute format('alter table public.bs_features add constraint bs_features_kind_check check ((%s) or kind=''direct_messages'')',rule);
end $$;
insert into public.bs_features values('direct_messages',false,'Enable after inbox checks');
create table bs_private.dm_preferences(
 member uuid primary key references public.bs_members on delete cascade,
 enabled boolean not null default false, disclosed_at timestamptz
);
create table bs_private.dm_threads(
 id uuid primary key default gen_random_uuid(),
 a uuid not null references public.bs_members on delete cascade,
 b uuid not null references public.bs_members on delete cascade,
 requester uuid not null references public.bs_members on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','declined','closed')),
 created timestamptz not null default now(),changed timestamptz not null default now(),
 unique(a,b),check(a<b),check(requester in (a,b))
);
create table bs_private.dm_messages(
 id bigint generated always as identity primary key,
 thread uuid not null references bs_private.dm_threads on delete cascade,
 author uuid not null references public.bs_members on delete cascade,
 body text not null check(length(trim(body)) between 1 and 1200),
 nonce uuid not null,stamp timestamptz not null default now(),unique(thread,author,nonce)
);
create index dm_history on bs_private.dm_messages(thread,id desc);
create table bs_private.dm_reads(
 thread uuid references bs_private.dm_threads on delete cascade,
 member uuid references public.bs_members on delete cascade,last_read bigint not null,
 primary key(thread,member)
);
create table bs_private.dm_reports(
 id uuid primary key default gen_random_uuid(),message bigint not null references bs_private.dm_messages on delete cascade,
 reporter uuid not null references public.bs_members on delete cascade,
 reason text not null check(length(trim(reason)) between 8 and 500),created timestamptz not null default now(),
 unique(message,reporter)
);
create table bs_private.dm_investigations(
 id uuid primary key default gen_random_uuid(),founder uuid not null,
 reference text not null check(length(trim(reference)) between 8 and 100),
 reason text not null check(length(trim(reason)) between 20 and 500),
 thread uuid not null references bs_private.dm_threads on delete cascade,
 starts timestamptz not null,ends timestamptz not null,expires timestamptz not null default now()+interval '7 days',
 closed_reason text check(closed_reason is null or length(closed_reason) between 12 and 500),
 created timestamptz not null default now(),check(ends>=starts and ends-starts<=interval '24 hours')
);
create table bs_private.dm_reviews(
 id uuid primary key default gen_random_uuid(),founder uuid not null,thread uuid not null references bs_private.dm_threads on delete cascade,
 message bigint not null references bs_private.dm_messages on delete cascade,
 report uuid references bs_private.dm_reports on delete cascade,
 investigation uuid references bs_private.dm_investigations on delete cascade,
 reason text not null check(length(trim(reason)) between 12 and 500),stamp timestamptz not null default now(),
 check(num_nonnulls(report,investigation)=1)
);
do $$
declare t text;
begin
 foreach t in array array['dm_preferences','dm_threads','dm_messages','dm_reads','dm_reports','dm_investigations','dm_reviews'] loop
 execute format('alter table bs_private.%I enable row level security',t);
 execute format('revoke all on bs_private.%I from public,anon,authenticated',t);
 end loop;
end $$;
create function bs_private.dm_opted(who uuid) returns boolean language sql stable set search_path='' as $$
 select bs_private.builder_ok(who) and exists(select from bs_private.dm_preferences where member=who and enabled and disclosed_at is not null)
$$;
create function bs_private.dm_access(t bs_private.dm_threads) returns boolean language sql stable set search_path='' as $$
 select auth.uid() in (t.a,t.b) and bs_private.builder_ok(t.a) and bs_private.builder_ok(t.b)
 and bs_private.allowed(case when t.a=auth.uid() then t.b else t.a end)
$$;
revoke all on function bs_private.dm_opted(uuid),bs_private.dm_access(bs_private.dm_threads) from public,anon,authenticated;

create function public.bs_dm(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); target uuid:=(p->>'member')::uuid; ident uuid:=(p->>'thread')::uuid;
 t bs_private.dm_threads; m bs_private.dm_messages; text_body text:=trim(p->>'body'); mid bigint; who uuid;
begin
 perform bs_private.require_feature('direct_messages');
 if not bs_private.builder_ok(me) then raise exception 'Messages are currently for eligible verified adults.'; end if;
 if action='preferences' then
  if (p->>'enabled')::boolean and not coalesce((p->>'acknowledged')::boolean,false) then raise exception 'Read and acknowledge the safety review note first.'; end if;
  insert into bs_private.dm_preferences(member,enabled,disclosed_at) values(me,(p->>'enabled')::boolean,case when (p->>'acknowledged')::boolean then now() end)
  on conflict(member) do update set enabled=excluded.enabled,disclosed_at=coalesce(bs_private.dm_preferences.disclosed_at,excluded.disclosed_at);
  return 'true';
 elsif action='inbox' then
  return jsonb_build_object('enabled',bs_private.dm_opted(me),'founder',public.bs_is_leader(),
   'safety',coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'thread',v.thread,'stamp',v.stamp)) from bs_private.dm_reviews v join bs_private.dm_threads d on d.id=v.thread where me in (d.a,d.b)),'[]'),
   'threads',coalesce((select jsonb_agg(x order by x.changed desc) from (
    select d.id,d.status,d.requester=me as outgoing,d.changed,
     other.username,other.display_name,
     exists(select from bs_private.dm_messages msg where msg.thread=d.id and msg.author<>me
      and msg.id>coalesce((select last_read from bs_private.dm_reads where thread=d.id and member=me),0)) as unread
    from bs_private.dm_threads d join public.bs_members other on other.id=case when d.a=me then d.b else d.a end
    where bs_private.dm_access(d) and (d.status<>'pending' or bs_private.dm_opted(d.a) and bs_private.dm_opted(d.b))
    order by d.changed desc limit 100)x),'[]'));
 elsif action='find' then
  if not bs_private.dm_opted(me) then raise exception 'Enable message requests first.'; end if;
  perform bs_private.rate_limit('dm find','1 second');
  if length(trim(p->>'query'))<3 then return '[]'; end if;
  return coalesce((select jsonb_agg(x) from (
   select v.id,v.username,v.display_name from public.bs_members v
   where v.id<>me and bs_private.dm_opted(v.id) and bs_private.allowed(v.id)
    and (v.discoverable or public.bs_is_leader())
    and position(lower(trim(p->>'query')) in lower(v.username||' '||v.display_name))>0
   order by v.username limit 10)x),'[]');
 elsif action in ('status','request') then
  if target is null or target=me or not bs_private.dm_opted(target) or not bs_private.allowed(target) then raise exception 'Member unavailable for Messages.'; end if;
  select * into t from bs_private.dm_threads where a=least(me,target) and b=greatest(me,target);
  if t.id is null and not public.bs_is_leader() and not exists(select from public.bs_members where id=target and discoverable) then raise exception 'Member unavailable for Messages.'; end if;
  if action='status' then return jsonb_build_object('thread',t.id,'status',t.status,'enabled',bs_private.dm_opted(me)); end if;
  if not bs_private.dm_opted(me) then raise exception 'Enable message requests first.'; end if;
  if t.id is not null then
   if t.status in ('closed','declined') then raise exception 'A new request is unavailable.'; end if;
   return to_jsonb(t.id);
  end if;
  perform bs_private.rate_limit('dm request','30 seconds');
  if (select count(*) from bs_private.dm_threads where requester=me and created>now()-interval '24 hours')>=10 then raise exception 'Daily request limit reached'; end if;
  insert into bs_private.dm_threads(a,b,requester) values(least(me,target),greatest(me,target),me)
   on conflict(a,b) do nothing returning id into ident;
  if ident is null then select id into ident from bs_private.dm_threads where a=least(me,target) and b=greatest(me,target); end if;
  return to_jsonb(ident);
 end if;
 select * into t from bs_private.dm_threads where id=ident for update;
 if not found or not (case when action='report' then me in (t.a,t.b) else bs_private.dm_access(t) end) then raise exception 'Conversation unavailable'; end if;
 if action='participant' then return to_jsonb(case when t.a=me then t.b else t.a end); end if;
 if action='accept' and t.status='pending' and t.requester<>me and bs_private.dm_opted(t.a) and bs_private.dm_opted(t.b) then
  update bs_private.dm_threads set status='accepted',changed=now() where id=ident;return 'true';
 elsif action='decline' and t.status='pending' and t.requester<>me then
  update bs_private.dm_threads set status='declined',changed=now() where id=ident;return 'true';
 elsif action='close' then
  update bs_private.dm_threads set status='closed',changed=now() where id=ident;return 'true';
 elsif action='read' and t.status in ('accepted','closed') then
  return jsonb_build_object('messages',coalesce((select jsonb_agg(x order by x.id) from (
   select msg.id::text as id,msg.author=me as own,msg.body,msg.stamp from bs_private.dm_messages msg
   where msg.thread=ident and (p->>'before' is null or msg.id<(p->>'before')::bigint)
   order by msg.id desc limit 50)x),'[]'),
   'can_send',t.status='accepted' and bs_private.dm_opted(t.a) and bs_private.dm_opted(t.b),
   'reviews',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'stamp',r.stamp,'note','A message in this conversation was reviewed by the founder for safety.')) from bs_private.dm_reviews r where r.thread=ident),'[]'));
 elsif action='seen' and t.status in ('accepted','closed') then
  if not exists(select from bs_private.dm_messages where thread=ident and id=(p->>'cursor')::bigint) then raise exception 'Message unavailable'; end if;
  insert into bs_private.dm_reads values(ident,me,(p->>'cursor')::bigint)
   on conflict(thread,member) do update set last_read=excluded.last_read where bs_private.dm_reads.last_read<excluded.last_read;return 'true';
 elsif action='send' and t.status='accepted' and bs_private.dm_opted(t.a) and bs_private.dm_opted(t.b) then
  if text_body is null or length(text_body) not between 1 and 1200 or p->>'nonce' is null then raise exception 'Enter up to 1200 characters'; end if;
  select * into m from bs_private.dm_messages where thread=ident and author=me and nonce=(p->>'nonce')::uuid;
  if found then
   if m.body<>text_body then raise exception 'Message retry differs'; end if;return to_jsonb(m.id::text);
  end if;
  perform bs_private.rate_limit('dm send','2 seconds');
  if (select count(*) from bs_private.dm_messages where author=me and stamp>now()-interval '24 hours')>=200 then raise exception 'Daily message limit reached'; end if;
  insert into bs_private.dm_messages(thread,author,body,nonce) values(ident,me,text_body,(p->>'nonce')::uuid) returning id into mid;
  update bs_private.dm_threads set changed=now() where id=ident;return to_jsonb(mid::text);
 elsif action='report' then
  select * into m from bs_private.dm_messages where id=(p->>'message')::bigint and thread=ident;
  if not found or m.author=me then raise exception 'Message unavailable'; end if;
  perform bs_private.rate_limit('dm report','10 seconds');
  insert into bs_private.dm_reports(message,reporter,reason) values(m.id,me,trim(p->>'reason'))
   on conflict(message,reporter) do nothing;
  return 'true';
 else raise exception 'Action unavailable'; end if;
end $$;
revoke all on function public.bs_dm(text,jsonb) from public,anon;
grant execute on function public.bs_dm(text,jsonb) to authenticated;

create function public.bs_dm_review(action text,p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r bs_private.dm_reports; c bs_private.dm_investigations;
 m bs_private.dm_messages; record_id uuid; note_text text:=trim(p->>'reason');
begin
 perform bs_private.require_feature('direct_messages');
 if not public.bs_is_leader() then raise exception 'Founder access required'; end if;
 if action='reports' then
  return coalesce((select jsonb_agg(x) from (
   select id,created from bs_private.dm_reports order by created desc limit 30)x),'[]');
 end if;
 if action='investigate' then
  if note_text is null or length(note_text) not between 20 and 500 or length(trim(p->>'reference')) not between 8 and 100 then raise exception 'Document the specific investigation and reference'; end if;
  perform bs_private.rate_limit('dm investigation','30 seconds');
  insert into bs_private.dm_investigations(founder,reference,reason,thread,starts,ends)
   values(me,trim(p->>'reference'),note_text,(p->>'thread')::uuid,(p->>'starts')::timestamptz,(p->>'ends')::timestamptz) returning id into record_id;
  perform bs_private.audit_event('dm investigation',record_id::text,'{}');return to_jsonb(record_id);
 elsif action='close' then
  if note_text is null or length(note_text) not between 12 and 500 then raise exception 'A closure reason is required'; end if;
  update bs_private.dm_investigations set expires=now(),closed_reason=note_text where id=(p->>'investigation')::uuid and founder=me returning id into record_id;
  if not found then raise exception 'Investigation unavailable'; end if;
  perform bs_private.audit_event('dm investigation closed',record_id::text,'{}');
  return 'true';
 elsif action='read' then
  if note_text is null or length(note_text) not between 12 and 500 then raise exception 'A specific review reason is required'; end if;
  perform bs_private.rate_limit('dm safety read','10 seconds');
  if (select count(*) from bs_private.dm_reviews where founder=me and stamp>now()-interval '24 hours')>=20 then raise exception 'Daily safety read limit reached'; end if;
  if p->>'report' is not null and p->>'investigation' is null then
   select * into r from bs_private.dm_reports where id=(p->>'report')::uuid;
   if not found then raise exception 'Report unavailable'; end if;
   select * into m from bs_private.dm_messages where id=r.message;
  elsif p->>'investigation' is not null and p->>'report' is null then
   select * into c from bs_private.dm_investigations where id=(p->>'investigation')::uuid and founder=me and expires>now();
   if not found then raise exception 'Investigation unavailable'; end if;
   select * into m from bs_private.dm_messages where id=(p->>'message')::bigint and thread=c.thread and stamp between c.starts and c.ends;
  else raise exception 'Choose one report or documented investigation'; end if;
  if m.id is null then raise exception 'Message outside authorized scope'; end if;
  insert into bs_private.dm_reviews(founder,thread,message,report,investigation,reason)
   values(me,m.thread,m.id,r.id,c.id,note_text) returning id into record_id;
  perform bs_private.audit_event('dm safety read',record_id::text,'{}');
  return jsonb_build_object('review',record_id,'message',m.id::text,'thread',m.thread,'body',m.body,'stamp',m.stamp);
 else raise exception 'Action unavailable'; end if;
end $$;
revoke all on function public.bs_dm_review(text,jsonb) from public,anon;
grant execute on function public.bs_dm_review(text,jsonb) to authenticated;

create function bs_private.dm_notices() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(x),'[]') from (
  select 'Message request awaiting your decision' as message,t.changed as stamp,'#messages/'||t.id as href,'Open request' as label
  from bs_private.dm_threads t where bs_private.enabled('direct_messages') and bs_private.dm_access(t)
   and bs_private.dm_opted(t.a) and bs_private.dm_opted(t.b) and t.status='pending' and t.requester<>auth.uid()
  union all
  select 'Unread direct messages',max(m.stamp),'#messages/'||t.id,'Open conversation'
  from bs_private.dm_threads t join bs_private.dm_messages m on m.thread=t.id
  where bs_private.enabled('direct_messages') and bs_private.dm_access(t) and t.status='accepted'
   and bs_private.dm_opted(t.a) and bs_private.dm_opted(t.b) and m.author<>auth.uid()
   and m.id>coalesce((select last_read from bs_private.dm_reads where thread=t.id and member=auth.uid()),0)
  group by t.id
  union all
  select 'Safety review recorded in Messages',max(r.stamp),'#messages/'||t.id,'View safety notice'
  from bs_private.dm_threads t join bs_private.dm_reviews r on r.thread=t.id
  where bs_private.enabled('direct_messages') and bs_private.dm_access(t) and bs_private.dm_opted(t.a) and bs_private.dm_opted(t.b) group by t.id
 )x where exists(select from bs_private.preferences where id=auth.uid() and alerts)
$$;
revoke all on function bs_private.dm_notices() from public,anon,authenticated;
do $migration$
declare original text; patched text;
begin
 original:=pg_get_functiondef('public.bs_dashboard()'::regprocedure);
 patched:=replace(original,'return data;', $code$
 data:=jsonb_set(data,'{notices}',(select coalesce(jsonb_agg(x order by (x->>'stamp')::timestamptz desc),'[]')
  from jsonb_array_elements(coalesce(nullif(data->'notices','null'::jsonb),'[]')||bs_private.dm_notices()) x));
 return data;
 $code$);
 if patched=original then raise exception 'Review inbox notification integration';end if;
 execute patched;
end $migration$;
