-- Explicit chat-scoped AI messages; never a member account or public AI feed row.
create table bs_private.chat_ai_settings(member uuid primary key references public.bs_members on delete cascade,policy text not null check(policy='general-ai-v1'),accepted boolean not null default false);
create table bs_private.chat_ai_messages(
 id uuid primary key,author uuid not null references public.bs_members on delete cascade,
 channel text not null check(channel in ('general','project')),project uuid references bs_private.projects on delete cascade,
 question text check(length(question) between 1 and 1193),answer text check(length(answer) between 1 and 3000),
 state text not null default 'queued' check(state in ('queued','generating','published','failed','removed','deleted')),
 input_screened boolean not null default false,created timestamptz not null default now(),started timestamptz,
 check((channel='general' and project is null) or (channel='project' and project is not null and project='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a')),
 check(author='24388da0-736c-4bbd-887c-d19c1ddace07')
);
create table bs_private.chat_ai_reports(post uuid references bs_private.chat_ai_messages on delete cascade,reporter uuid references public.bs_members on delete cascade,reason text not null check(length(reason) between 8 and 500),created timestamptz not null default now(),primary key(post,reporter));
alter table bs_private.chat_ai_reports enable row level security;
revoke all on bs_private.chat_ai_reports from public,anon,authenticated,service_role;
create index chat_ai_scope on bs_private.chat_ai_messages(channel,project,created desc);
alter table bs_private.chat_ai_settings enable row level security;
alter table bs_private.chat_ai_messages enable row level security;
revoke all on bs_private.chat_ai_settings,bs_private.chat_ai_messages from public,anon,authenticated,service_role;
create function bs_private.chat_ai_scope(c text,pid uuid) returns boolean language sql immutable set search_path='' as $$
 select (c='general' and pid is null) or (c='project' and pid='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a')
$$;
create function bs_private.chat_ai_writer(who uuid,c text,pid uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(bs_private.chat_ai_scope(c,pid),false) and bs_private.enabled('chat')
 and who='24388da0-736c-4bbd-887c-d19c1ddace07' and bs_private.ask_talia_adult(who)
 and bs_private.activity_eligible(who,false) and exists(select from bs_private.admins a where a.id=who and a.is_leader)
 and (c='general' or bs_private.enabled('project') and bs_private.enabled('workspaces')
  and bs_private.stormbound_requester(pid,who) and bs_private.stormbound_manager(pid,who))
$$;
create function bs_private.chat_ai_consent(who uuid,c text,pid uuid) returns boolean language sql stable set search_path='' as $$
 select case when c='general' then exists(select from bs_private.chat_ai_settings s where s.member=who and s.policy='general-ai-v1' and s.accepted)
 else exists(select from bs_private.project_ai_consent s where s.project=pid and s.member=who and s.policy='stormbound-ai-v1' and s.accepted) end
$$;
create function bs_private.chat_ai_lock(who uuid,c text,pid uuid) returns void language sql set search_path='' as $$
 select pg_advisory_xact_lock(hashtextextended(case when c='general' then 'chat-ai-general-consent:'||who::text else 'project-ai-consent:'||pid::text||who::text end,0))
$$;
create function public.bs_chat_talia(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();c text:=p->>'channel';pid uuid:=(p->>'project')::uuid;rid uuid:=(p->>'id')::uuid;
 q text;item bs_private.chat_ai_messages;why text:=trim(p->>'reason');policy text:=case when c='general' then 'general-ai-v1' else 'stormbound-ai-v1' end;
begin
 if not coalesce(bs_private.chat_ai_scope(c,pid),false) or not coalesce(bs_private.active_member(),false) or not bs_private.enabled('chat')
  or (c='project' and (not bs_private.enabled('project') or not bs_private.enabled('workspaces') or not coalesce(bs_private.project_ai_member(pid,me),false))) then raise exception 'CHAT_AI_DENIED';end if;
 if jsonb_typeof(p) is distinct from 'object' or exists(select from jsonb_object_keys(p) k where k not in ('channel','project','id','body','policy','reason')) then raise exception 'CHAT_AI_DENIED';end if;
 if action='status' then return jsonb_build_object('eligible',coalesce(bs_private.chat_ai_writer(me,c,pid),false),'pilot_owner',me='24388da0-736c-4bbd-887c-d19c1ddace07' and bs_private.ask_talia_adult(me) and exists(select from bs_private.admins a where a.id=me and a.is_leader),'consented',bs_private.chat_ai_consent(me,c,pid),'policy',policy);end if;
 if action='list' then return coalesce((select jsonb_agg(x order by x.created,x.id) from (
  select a.id,a.author,a.question,a.answer,a.created,a.author=me as mine,
   case when a.state='generating' and a.started<now()-interval '90 seconds' or a.state='queued' and a.created<now()-interval '10 minutes' then 'failed' else a.state end as state,
   case when m.discoverable or m.id=me then coalesce(nullif(m.display_name,''),m.username) else 'Community member' end as name
  from bs_private.chat_ai_messages a join public.bs_members m on m.id=a.author
  where a.channel=c and a.project is not distinct from pid and a.created>now()-interval '30 days' and a.state<>'deleted' and a.question is not null
   and (a.input_screened or a.author=me) and not m.suspended and bs_private.allowed(a.author)
  order by a.created desc,a.id desc limit 60)x),'[]');end if;
 if action in ('accept','revoke') then
  if not coalesce(bs_private.chat_ai_writer(me,c,pid),false) or p->>'policy' is distinct from policy then raise exception 'CHAT_AI_DENIED';end if;
  if c='project' then return public.bs_project_talia(action,p||jsonb_build_object('project',pid));end if;
  perform bs_private.chat_ai_lock(me,c,pid);
  insert into bs_private.chat_ai_settings values(me,policy,action='accept') on conflict(member) do update set accepted=excluded.accepted;
  perform bs_private.audit_event('chat ai consent '||action,'general','{}');return 'true';
 end if;
 if action='prepare' then
  if not coalesce(bs_private.chat_ai_writer(me,c,pid),false) then raise exception 'CHAT_AI_DENIED';end if;
  perform bs_private.chat_ai_lock(me,c,pid);
  if p->>'policy' is distinct from policy or not bs_private.chat_ai_consent(me,c,pid) then raise exception 'AI_CONSENT';end if;
  if rid is null or left(p->>'body',7) is distinct from '@Talia ' then raise exception 'CHAT_AI_DENIED';end if;
  q:=substring(p->>'body' from 8);
  if length(q) not between 1 and 1193 or length(trim(q))=0 or octet_length(q)>6000 then raise exception 'CHAT_AI_DENIED';end if;
  perform pg_advisory_xact_lock(hashtextextended('chat-ai-id:'||rid::text,0));
  select a.* into item from bs_private.chat_ai_messages a where a.id=rid;
  if found then
   if item.author is distinct from me or item.channel is distinct from c or item.project is distinct from pid or item.question is distinct from q then raise exception 'AI_DUPLICATE';end if;
   return jsonb_build_object('id',rid,'state',item.state);
  end if;
  perform bs_private.rate_limit('chat ai prepare','3 seconds');
  delete from bs_private.chat_ai_messages where created<now()-interval '30 days';
  insert into bs_private.chat_ai_messages(id,author,channel,project,question) values(rid,me,c,pid,q);
  return jsonb_build_object('id',rid,'state','queued');
 end if;
 select a.* into item from bs_private.chat_ai_messages a where a.id=rid and a.channel=c and a.project is not distinct from pid for update;
 if not found or not bs_private.allowed(item.author) then raise exception 'CHAT_AI_DENIED';end if;
 if action='delete' and item.author=me then
  if item.state='generating' then perform bs_private.bs_ask_talia_gate_v2('fail',jsonb_build_object('member',me,'id',rid,'run',(select a.run from bs_private.ask_talia_posts a where a.id=rid),'safety',false));end if;
  update bs_private.chat_ai_messages set question=null,answer=null,state='deleted',input_screened=false where id=rid;
  perform bs_private.audit_event('chat ai delete',rid::text,jsonb_build_object('channel',c));return 'true';
 elsif action='report' and item.input_screened and item.state='published' and length(why) between 8 and 500 then
  if (select count(*) from bs_private.ask_talia_reports where reporter=me and created>now()-interval '1 day')>=10 then raise exception 'Report limit reached';end if;
  perform bs_private.rate_limit('ask talia report','10 seconds');
  insert into bs_private.chat_ai_reports values(rid,me,why,now()) on conflict do nothing;
  insert into bs_private.ask_talia_reports values(rid,me,'Chat AI report. Exact originating chat authorization is required for content access.',now()) on conflict do nothing;
  update bs_private.ask_talia_posts set state='failed',question=null,answer=null,error_code='chat_report' where id=rid;
  update bs_private.chat_ai_messages set answer=null,state='removed' where id=rid;
  perform bs_private.audit_event('chat ai report',rid::text,jsonb_build_object('channel',c));return 'true';
 end if;
 raise exception 'CHAT_AI_DENIED';
end $$;
create function public.bs_chat_talia_gate(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;rid uuid:=(p->>'id')::uuid;c text:=p->>'channel';pid uuid:=(p->>'project')::uuid;item bs_private.chat_ai_messages;result jsonb;
begin
 if action is null or action not in ('status','begin','attempt','input','complete','fail') or not coalesce(bs_private.chat_ai_scope(c,pid),false) then raise exception 'CHAT_AI_DENIED';end if;
 select a.* into item from bs_private.chat_ai_messages a where a.id=rid and a.author=me and a.channel=c and a.project is not distinct from pid for update;
 if not found then raise exception 'CHAT_AI_DENIED';end if;
 if action<>'fail' then
  if not coalesce(bs_private.chat_ai_writer(me,c,pid),false) then raise exception 'CHAT_AI_DENIED';end if;
  perform bs_private.chat_ai_lock(me,c,pid);
  if not bs_private.chat_ai_consent(me,c,pid) then raise exception 'AI_CONSENT';end if;
  if item.question is null or item.state not in ('queued','generating') then raise exception 'AI_DUPLICATE';end if;
  if action='status' then return bs_private.bs_ask_talia_gate_v2(action,p);end if;
 end if;
 if action='begin' then
  if item.state<>'queued' or item.created<now()-interval '10 minutes' or p->>'question' is distinct from item.question
   or p->>'consent' is distinct from (case when c='general' then 'general-ai-v1' else 'stormbound-ai-v1' end) then raise exception 'AI_DUPLICATE';end if;
  result:=bs_private.bs_ask_talia_gate_v2(action,p||jsonb_build_object('question','Chat-scoped AI guidance','consent','ask-talia-public-v2','units',3));
  update bs_private.ask_talia_posts set question=null where id=rid;
  update bs_private.chat_ai_messages set state='generating',started=now() where id=rid;
  return result;
 end if;
 if action='fail' and item.state='queued' then update bs_private.chat_ai_messages set state='failed',input_screened=false where id=rid;return 'true';end if;
 if item.state<>'generating' then raise exception 'AI_DUPLICATE';end if;
 result:=bs_private.bs_ask_talia_gate_v2(action,case when action='complete' then p||jsonb_build_object('answer','Chat-scoped response') else p end);
 if action='input' then update bs_private.chat_ai_messages set input_screened=true where id=rid;
 elsif action='complete' then
  if length(p->>'answer') not between 1 and 3000 or p->>'answer' is null then raise exception 'CHAT_AI_DENIED';end if;
  update bs_private.chat_ai_messages set answer=p->>'answer',state='published' where id=rid;
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=rid;
 elsif action='fail' then update bs_private.chat_ai_messages set state='failed',answer=null,input_screened=false where id=rid;end if;
 return result;
end $$;
revoke all on function bs_private.chat_ai_scope(text,uuid),bs_private.chat_ai_writer(uuid,text,uuid),bs_private.chat_ai_consent(uuid,text,uuid),bs_private.chat_ai_lock(uuid,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.bs_chat_talia(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_chat_talia(text,jsonb) to authenticated;
revoke all on function public.bs_chat_talia_gate(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_chat_talia_gate(text,jsonb) to service_role;
-- Accounting rows contain no transcript and are excluded from the public submissions menu.
do $menu$
declare src text:=pg_get_functiondef('public.bs_ask_talia_public(text,jsonb)'::regprocedure);needle text:='where author=me and state<>''deleted''';
begin
 if position(needle in src)=0 then raise exception 'Public submissions contract changed';end if;
 execute replace(src,needle,needle||' and not exists(select from bs_private.chat_ai_messages chat_entry where chat_entry.id=bs_private.ask_talia_posts.id)');
end $menu$;
do $guide$
declare src text:=pg_get_functiondef('bs_private.ai_navigation(uuid,text,uuid)'::regprocedure);
begin
 if position('navigation-v2-20261229' in src)=0 then raise exception 'Navigation catalogue contract changed';end if;
 src:=replace(src,'navigation-v2-20261229','navigation-v3-20261229');
 src:=replace(src,'Member text chat; posting requires account permissions.','Member text chat. Founder adult pilot: begin with exactly @Talia followed by a space, preview only your question, consent, then confirm. Reply stays here; no history or attachments are sent.');
 src:=replace(src,'Discussions are longer updates; Chat is project-only.','Discussions are longer updates; Chat is project-only. In authorized Stormbound Chat, Ryan may explicitly start @Talia followed by a space, preview and accept separate project consent. Active scoped grant required; AI replies only there and never edits tasks/code.');
 execute src;
end $guide$;
