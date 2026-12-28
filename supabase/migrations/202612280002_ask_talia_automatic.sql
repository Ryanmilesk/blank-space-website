-- Additive v2; do not enable production here. Existing posts/configuration are preserved.
alter table bs_private.ask_talia_config add column automatic_enabled boolean not null default false;
alter table bs_private.ask_talia_posts add column screening_version integer not null default 0,
 add column input_screened boolean not null default false,add column output_screened boolean not null default false,
 add column reserved_calls integer not null default 0,add column provider_calls integer not null default 0;
alter table bs_private.ask_talia_posts drop constraint ask_talia_posts_consent_check;
alter table bs_private.ask_talia_posts add constraint ask_talia_posts_consent_check check(consent in ('ask-talia-public-v1','ask-talia-public-v2'));
alter table bs_private.ask_talia_days add column provider_calls integer not null default 0,add column founder_provider_calls integer not null default 0;
alter table bs_private.ask_talia_users add column provider_calls integer not null default 0;

create function public.bs_ask_talia_gate_v2(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;rid uuid:=(p->>'id')::uuid;token uuid:=(p->>'run')::uuid;
 today date:=(now() at time zone 'UTC')::date;c bs_private.ask_talia_config;u bs_private.ask_talia_users;g bs_private.ask_talia_days;item bs_private.ask_talia_posts;
 founder boolean;units integer:=(p->>'units')::integer;enabled boolean;
begin
 select * into c from bs_private.ask_talia_config where id;
 enabled:=coalesce(c.enabled and c.moderation_ready and c.automatic_enabled,false);
 if action='status' then
  if not bs_private.ask_talia_adult(me) then raise exception 'AI_AGE_OR_ACCOUNT';end if;
  return jsonb_build_object('enabled',enabled,'version',2);
 end if;
 if action not in ('begin','attempt','input','complete','fail') or me is null or rid is null then raise exception 'AI_DENIED';end if;
 -- Serialize all runs for this author, including runs spanning UTC midnight.
 perform pg_advisory_xact_lock(hashtextextended('ask-talia-v2:'||me::text,0));
 insert into bs_private.ask_talia_days(day) values(today) on conflict do nothing;
 select * into g from bs_private.ask_talia_days where day=today for update;
 insert into bs_private.ask_talia_users(member,day) values(me,today) on conflict do nothing;
 select * into u from bs_private.ask_talia_users where member=me and day=today for update;
 founder:=exists(select from bs_private.admins where id=me and is_leader);
 if action='begin' then
  if not bs_private.ask_talia_adult(me) then raise exception 'AI_AGE_OR_ACCOUNT';end if;
  if not enabled then raise exception 'AI_DISABLED';end if;
  if p->>'consent' is distinct from 'ask-talia-public-v2' then raise exception 'AI_CONSENT';end if;
  if units is null or units not in (3,4) or length(trim(p->>'question')) not between 1 and 2000 or p->>'question' is null then raise exception 'AI_DENIED';end if;
  if exists(select from bs_private.ask_talia_posts where id=rid) then raise exception 'AI_DUPLICATE';end if;
  if exists(select from bs_private.ask_talia_users where member=me and (lease_until>now() or last_at>now()-interval '10 seconds')) then raise exception 'AI_BUSY';end if;
  -- Small, server-authoritative concurrent-call ceiling applies to founder too.
  if (select count(*) from bs_private.ask_talia_posts where state='generating' and started>now()-interval '90 seconds')>=2 then raise exception 'AI_BUSY';end if;
  if not founder and (g.submissions>=c.global_daily or u.submissions>=c.user_daily or g.requests+units>c.global_daily or u.requests+units>c.user_daily) then raise exception 'AI_DAILY_LIMIT';end if;
  update bs_private.ask_talia_posts set state='failed',question=null,answer=null,error_code='expired' where screening_version=2 and state='generating' and started<=now()-interval '90 seconds';
  token:=gen_random_uuid();
  insert into bs_private.ask_talia_posts(id,author,alias,question,state,consent,screening_version,reserved_calls,run,started)
   values(rid,me,'Member '||left(replace(gen_random_uuid()::text,'-',''),8),p->>'question','generating','ask-talia-public-v2',2,units,token,now());
  update bs_private.ask_talia_days set submissions=submissions+case when founder then 0 else 1 end,requests=requests+case when founder then 0 else units end,
   founder_submissions=founder_submissions+case when founder then 1 else 0 end,founder_requests=founder_requests+case when founder then units else 0 end where day=today;
  update bs_private.ask_talia_users set submissions=submissions+1,requests=requests+units,last_at=now(),last_generation=now(),lease_until=now()+interval '90 seconds',active_run=token where member=me and day=today;
  delete from bs_private.ask_talia_posts where created<now()-interval '30 days';
  delete from bs_private.ask_talia_days where day<today-30;
  delete from bs_private.ask_talia_users where day<today-30;
  return jsonb_build_object('run',token);
 end if;
 select * into item from bs_private.ask_talia_posts where id=rid for update;
 if item.author is distinct from me or token is null or item.run is distinct from token or item.screening_version<>2 or item.state<>'generating' then raise exception 'AI_DUPLICATE';end if;
 if action='fail' then
  update bs_private.ask_talia_posts set state=case when p->'safety'='true'::jsonb then 'rejected' else 'failed' end,question=null,answer=null,error_code=case when p->'safety'='true'::jsonb then 'screening_denied' else 'unavailable' end where id=rid;
 else
  if not enabled or not bs_private.ask_talia_adult(me) or item.started<=now()-interval '90 seconds' then raise exception 'AI_DISABLED';end if;
  if action='attempt' then
   if item.provider_calls>=item.reserved_calls then raise exception 'AI_DAILY_LIMIT';end if;
   update bs_private.ask_talia_posts set provider_calls=provider_calls+1 where id=rid;
   update bs_private.ask_talia_days set provider_calls=provider_calls+case when founder then 0 else 1 end,founder_provider_calls=founder_provider_calls+case when founder then 1 else 0 end where day=today;
   update bs_private.ask_talia_users set provider_calls=provider_calls+1 where member=me and day=today;
   return 'true';
  end if;
  if p->>'policy' is distinct from 'public13-v2' or p->>'decision' is distinct from 'allow' then raise exception 'AI_DENIED';end if;
  if action='input' and not item.input_screened and item.provider_calls=1 then
   update bs_private.ask_talia_posts set input_screened=true where id=rid;return 'true';
  elsif action='complete' and item.input_screened and item.provider_calls between 3 and item.reserved_calls and length(p->>'answer') between 1 and 3000 then
   update bs_private.ask_talia_posts set answer=p->>'answer',output_screened=true,state='published',published=now(),error_code=null where id=rid;
  else raise exception 'AI_DENIED';end if;
 end if;
 update bs_private.ask_talia_users set lease_until=null,active_run=null where member=me and active_run=token;
 return 'true';
end $$;
revoke all on function public.bs_ask_talia_gate_v2(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_ask_talia_gate_v2(text,jsonb) to service_role;

create function public.bs_ask_talia_public_v2(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if action='list' then return coalesce((select jsonb_agg(x order by x.published desc,x.id desc) from (
  select id,alias,question,answer,published from bs_private.ask_talia_posts where state='published' and question is not null and answer is not null
   and ((screening_version=2 and input_screened and output_screened) or (screening_version=0 and input_reviewer is not null and output_reviewer is not null))
   order by published desc,id desc limit 30)x),'[]');end if;
 -- Only the existing guest-safe catalogue; never query private tasks/projects/DMs.
 if action='sources' then return coalesce((select jsonb_agg(jsonb_build_object('title',left(x->>'title',160),'description',left(x->>'summary',1000)))
  from (select value x from jsonb_array_elements(public.bs_guest_catalogue()->'posts') where value->>'kind'='project' limit 20)s),'[]');end if;
 if action in ('mine','delete','report') then return public.bs_ask_talia_public(action,p);end if;
 raise exception 'Action denied';
end $$;
revoke all on function public.bs_ask_talia_public_v2(text,jsonb) from public;
grant execute on function public.bs_ask_talia_public_v2(text,jsonb) to anon,authenticated;

create function public.bs_ask_talia_manage_v2(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not bs_private.ask_talia_moderator(auth.uid()) then raise exception 'Moderator access required';end if;
 if action='queue' then return coalesce((select jsonb_agg(x order by x.created) from (
  select c.id,c.alias,c.question,c.answer,c.state,c.created,c.error_code,(select count(*) from bs_private.ask_talia_reports where post=c.id) as reports,
   coalesce((select jsonb_agg(reason) from (select reason from bs_private.ask_talia_reports where post=c.id order by created limit 10)r),'[]') as report_reasons
  from bs_private.ask_talia_posts c where c.state in ('failed','rejected','input_review','ready','output_review') or c.state='published' and exists(select from bs_private.ask_talia_reports where post=c.id) order by c.created limit 30)x),'[]');end if;
 if action in ('reject','remove') then return public.bs_ask_talia_manage(action,p);end if;
 raise exception 'Action denied: automatic screening cannot be bypassed';
end $$;
revoke all on function public.bs_ask_talia_manage_v2(text,jsonb) from public,anon;
grant execute on function public.bs_ask_talia_manage_v2(text,jsonb) to authenticated;
-- Retire legacy manual mutations. Existing public read/delete/report behavior stays intact.
revoke execute on function public.bs_ask_talia_manage(text,jsonb) from authenticated,service_role;
revoke execute on function public.bs_ask_talia_gate(text,jsonb) from service_role;
