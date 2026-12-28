-- New public AI feature only. Existing chats, DMs, tasks and accounts are untouched.
create table bs_private.ask_talia_config(
 id boolean primary key default true check(id),enabled boolean not null default false,moderation_ready boolean not null default false,
 user_daily integer not null default 8 check(user_daily between 1 and 10),global_daily integer not null default 60 check(global_daily between 1 and 100)
);
insert into bs_private.ask_talia_config(id) values(true);
create table bs_private.ask_talia_posts(
 id uuid primary key,author uuid not null references public.bs_members on delete cascade,
 alias text not null,question text check(length(trim(question)) between 1 and 2000),answer text check(length(answer) between 1 and 3000),
 state text not null check(state in ('input_review','ready','generating','output_review','published','failed','rejected','removed','deleted')),
 created timestamptz not null default now(),published timestamptz,input_reviewer uuid,output_reviewer uuid,run uuid,started timestamptz,
 consent text not null check(consent='ask-talia-public-v1'),error_code text
);
create index ask_talia_author on bs_private.ask_talia_posts(author,created desc);
create index ask_talia_public_feed on bs_private.ask_talia_posts(published desc) where state='published';
-- Member aggregate caps stay separate from counted, daily-exempt founder usage.
create table bs_private.ask_talia_days(day date primary key,submissions integer not null default 0,requests integer not null default 0,
 founder_submissions integer not null default 0,founder_requests integer not null default 0);
create table bs_private.ask_talia_users(
 member uuid references public.bs_members on delete cascade,day date,submissions integer not null default 0,requests integer not null default 0,
 last_at timestamptz,last_generation timestamptz,lease_until timestamptz,active_run uuid,primary key(member,day)
);
create table bs_private.ask_talia_reports(
 post uuid references bs_private.ask_talia_posts on delete cascade,reporter uuid references public.bs_members on delete cascade,
 reason text not null check(length(trim(reason)) between 8 and 500),created timestamptz not null default now(),primary key(post,reporter)
);
alter table bs_private.ask_talia_config enable row level security;
alter table bs_private.ask_talia_posts enable row level security;
alter table bs_private.ask_talia_days enable row level security;
alter table bs_private.ask_talia_users enable row level security;
alter table bs_private.ask_talia_reports enable row level security;
revoke all on bs_private.ask_talia_config,bs_private.ask_talia_posts,bs_private.ask_talia_days,bs_private.ask_talia_users,bs_private.ask_talia_reports from public,anon,authenticated;
create function bs_private.ask_talia_adult(who uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(bs_private.builder_ok(who),false) and exists(select from bs_private.age_band where id=who and band='adult')
$$;
create function bs_private.ask_talia_moderator(who uuid) returns boolean language sql stable set search_path='' as $$
 select bs_private.ask_talia_adult(who) and (exists(select from bs_private.admins where id=who) or exists(select from bs_private.staff where member=who and role='moderator'))
$$;
revoke all on function bs_private.ask_talia_adult(uuid),bs_private.ask_talia_moderator(uuid) from public,anon,authenticated;
-- Server-only gate: identity comes from verified Auth, never from client profile claims.
create function public.bs_ask_talia_gate(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;rid uuid:=(p->>'id')::uuid;token uuid:=(p->>'run')::uuid;
 today date:=(now() at time zone 'UTC')::date;c bs_private.ask_talia_config;u bs_private.ask_talia_users;g bs_private.ask_talia_days;item bs_private.ask_talia_posts;who uuid;is_founder boolean;units integer:=coalesce((p->>'units')::integer,1);
begin
 if not bs_private.ask_talia_adult(me) then raise exception 'AI_AGE_OR_ACCOUNT';end if;
 select * into c from bs_private.ask_talia_config where id;
 if not found then raise exception 'AI_DISABLED';end if;
 if action='status' then return jsonb_build_object('enabled',c.enabled and c.moderation_ready,'moderator',bs_private.ask_talia_moderator(me));end if;
 if action in ('finish','complete','fail') then
  if not bs_private.ask_talia_moderator(me) then raise exception 'AI_DENIED';end if;
  select * into item from bs_private.ask_talia_posts where id=rid for update;
  if item.run is distinct from token or token is null then raise exception 'AI_DUPLICATE';end if;
  if action='complete' then
   if not c.enabled or not c.moderation_ready or not bs_private.ask_talia_adult(item.author) then raise exception 'AI_DISABLED';end if;
   update bs_private.ask_talia_posts set answer=p->>'answer',state='output_review' where id=rid and state='generating';
  elsif action='fail' then update bs_private.ask_talia_posts set state=case when p->'safety'='true'::jsonb then 'rejected' else 'failed' end,error_code=case when p->'safety'='true'::jsonb then 'safety_denial' else 'provider_unavailable' end,question=case when p->'safety'='true'::jsonb then null else question end where id=rid and state='generating';end if;
  update bs_private.ask_talia_users set lease_until=null,active_run=null where member=item.author and day=today and active_run=token;
  return 'true';
 end if;
 if not c.enabled or not c.moderation_ready then raise exception 'AI_DISABLED';end if;
 if action not in ('submit','start') or rid is null then raise exception 'AI_DENIED';end if;
 who:=me;
 if action='start' then
  if not bs_private.ask_talia_moderator(me) then raise exception 'AI_DENIED';end if;
  select * into item from bs_private.ask_talia_posts where id=rid;
  if not found or not bs_private.ask_talia_adult(item.author) then raise exception 'AI_AGE_OR_ACCOUNT';end if;who:=item.author;
 elsif p->>'consent' is distinct from 'ask-talia-public-v1' then raise exception 'AI_CONSENT';end if;
 -- Exemption follows the request AUTHOR, never the generating admin or client claims.
 is_founder:=exists(select from bs_private.admins where id=who and is_leader);
 -- Consistent global -> user -> post locks prevent overspending and duplicate generations.
 insert into bs_private.ask_talia_days(day) values(today) on conflict do nothing;
 select * into g from bs_private.ask_talia_days where day=today for update;
 insert into bs_private.ask_talia_users(member,day) values(who,today) on conflict do nothing;
 select * into u from bs_private.ask_talia_users where member=who and day=today for update;
 delete from bs_private.ask_talia_days where day<today-30;
 delete from bs_private.ask_talia_users where day<today-30;
 if action='submit' then
  if exists(select from bs_private.ask_talia_posts where id=rid) then raise exception 'AI_DUPLICATE';end if;
  if not is_founder and (g.submissions>=c.global_daily or u.submissions>=c.user_daily) then raise exception 'AI_DAILY_LIMIT';end if;
  if u.last_at>now()-interval '10 seconds' then raise exception 'AI_BUSY';end if;
  delete from bs_private.ask_talia_posts where created<now()-interval '30 days';
  insert into bs_private.ask_talia_posts(id,author,alias,question,state,consent) values(rid,me,'Member '||left(replace(gen_random_uuid()::text,'-',''),8),p->>'question','input_review','ask-talia-public-v1');
  update bs_private.ask_talia_days set submissions=submissions+case when is_founder then 0 else 1 end,founder_submissions=founder_submissions+case when is_founder then 1 else 0 end where day=today;
  update bs_private.ask_talia_users set submissions=submissions+1,last_at=now() where member=who and day=today;
  return jsonb_build_object('status','input_review');
 end if;
 select * into item from bs_private.ask_talia_posts where id=rid for update;
 if item.state not in ('ready','failed') or item.input_reviewer is null then raise exception 'AI_REVIEW_REQUIRED';end if;
 if units not between 1 and 2 then raise exception 'AI_DENIED';end if;
 if not is_founder and (g.requests+units>c.global_daily or u.requests+units>c.user_daily) then raise exception 'AI_DAILY_LIMIT';end if;
 if u.lease_until>now() or u.last_generation>now()-interval '10 seconds' then raise exception 'AI_BUSY';end if;
 token:=gen_random_uuid();
 update bs_private.ask_talia_days set requests=requests+case when is_founder then 0 else units end,founder_requests=founder_requests+case when is_founder then units else 0 end where day=today;
 update bs_private.ask_talia_users set requests=requests+units,last_generation=now(),lease_until=now()+interval '60 seconds',active_run=token where member=who and day=today;
 update bs_private.ask_talia_posts set state='generating',run=token,started=now(),answer=null,error_code=null where id=rid;
 delete from bs_private.ask_talia_days where day<today-30;
 delete from bs_private.ask_talia_users where day<today-30;
 return jsonb_build_object('question',item.question,'run',token);
end $$;
revoke all on function public.bs_ask_talia_gate(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_ask_talia_gate(text,jsonb) to service_role;
create function public.bs_ask_talia_public(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();rid uuid:=(p->>'id')::uuid;
begin
 if action='list' then return coalesce((select jsonb_agg(x order by x.published desc,x.id desc) from (
  select id,alias,question,answer,published from bs_private.ask_talia_posts where state='published' and input_reviewer is not null and output_reviewer is not null and question is not null and answer is not null order by published desc,id desc limit 30)x),'[]');end if;
 if me is null then raise exception 'Sign in required';end if;
 if action='mine' then return coalesce((select jsonb_agg(x order by x.created desc) from (select id,alias,state,created from bs_private.ask_talia_posts where author=me and state<>'deleted' order by created desc limit 10)x),'[]');end if;
 if action='delete' then
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=rid and author=me;
  if not found then raise exception 'Post unavailable';end if;
 elsif action='report' and bs_private.activity_eligible(me,false) then
  if not exists(select from bs_private.ask_talia_posts where id=rid and state='published') then raise exception 'Post unavailable';end if;
  if (select count(*) from bs_private.ask_talia_reports where reporter=me and created>now()-interval '1 day')>=10 then raise exception 'Report limit reached';end if;
  perform bs_private.rate_limit('ask talia report','10 seconds');
  insert into bs_private.ask_talia_reports values(rid,me,p->>'reason',now()) on conflict do nothing;
 else raise exception 'Action denied';end if;
 perform bs_private.audit_event('ask talia '||action,rid::text,'{}');return 'true';
end $$;
revoke all on function public.bs_ask_talia_public(text,jsonb) from public;
grant execute on function public.bs_ask_talia_public(text,jsonb) to anon,authenticated;
create function public.bs_ask_talia_manage(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();rid uuid:=(p->>'id')::uuid;
begin
 if not bs_private.ask_talia_moderator(me) then raise exception 'Moderator access required';end if;
 if action='queue' then
  update bs_private.ask_talia_posts set state='failed',error_code='expired' where state='generating' and started<now()-interval '60 seconds';
  return coalesce((select jsonb_agg(x order by x.created) from (
  select c.id,c.alias,c.question,c.answer,c.state,c.created,c.error_code,(select count(*) from bs_private.ask_talia_reports where post=c.id) as reports,coalesce((select jsonb_agg(x.reason) from (select reason from bs_private.ask_talia_reports where post=c.id order by created limit 10)x),'[]') as report_reasons
  from bs_private.ask_talia_posts c where c.state in ('input_review','ready','output_review','failed') or c.state='published' and exists(select from bs_private.ask_talia_reports where post=c.id) order by c.created limit 30)x),'[]');end if;
 if action in ('approve_input','publish') then
  if p->'reviewed' is distinct from 'true'::jsonb or not exists(select from bs_private.ask_talia_config where id and enabled and moderation_ready) then raise exception 'Review and moderation availability required';end if;
  if action='approve_input' then update bs_private.ask_talia_posts set state='ready',input_reviewer=me where id=rid and state='input_review' and bs_private.ask_talia_adult(author);
  else update bs_private.ask_talia_posts set state='published',published=now(),output_reviewer=me where id=rid and state='output_review' and input_reviewer is not null and answer is not null and bs_private.ask_talia_adult(author);end if;
 elsif action in ('reject','remove') and length(trim(p->>'reason')) between 8 and 500 then
  update bs_private.ask_talia_posts set state=case when action='reject' then 'rejected' else 'removed' end,question=null,answer=null where id=rid and state<>'deleted';
 else raise exception 'Action denied';end if;
 if not found then raise exception 'Post unavailable';end if;
 perform bs_private.audit_event('ask talia moderation '||action,rid::text,jsonb_build_object('reason',p->>'reason'));return 'true';
end $$;
revoke all on function public.bs_ask_talia_manage(text,jsonb) from public,anon;
grant execute on function public.bs_ask_talia_manage(text,jsonb) to authenticated;
