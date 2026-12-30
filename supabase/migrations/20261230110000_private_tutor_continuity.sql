-- Explicitly supplied private learning notes; no import, summarization or retention job.
alter table bs_private.founder_ai_settings drop constraint founder_ai_settings_policy_check,
 add constraint founder_ai_settings_policy_check check(policy in ('founder-private-ai-v1','founder-private-ai-v2')),
 add column tutor boolean not null default false,add column profile text not null default '' check(length(profile)<=1000 and octet_length(profile)<=4000),
 add column recap text not null default '' check(length(recap)<=1000 and octet_length(recap)<=4000),
 add column use_profile boolean not null default false,add column use_recap boolean not null default false,
 add column context_enabled boolean not null default true,add column context_after timestamptz not null default '-infinity',add column memory_version bigint not null default 0;
create table bs_private.ai_provider_consents(member uuid references public.bs_members on delete cascade,scope text check(scope in ('public','founder-private')),policy text not null default 'openrouter-free-v1' check(policy='openrouter-free-v1'),accepted boolean not null default false,epoch bigint not null default 0,primary key(member,scope));
create table bs_private.ai_provider_runs(id uuid primary key references bs_private.ask_talia_posts on delete cascade,member uuid not null,scope text not null check(scope in ('public','founder-private')),consent_epoch bigint,input_provider text,generation_provider text,output_provider text,model text,
 check(input_provider is null or input_provider in ('Groq','OpenRouter')),check(generation_provider is null or generation_provider in ('Groq','OpenRouter')),check(output_provider is null or output_provider in ('Groq','OpenRouter')));
alter table bs_private.ai_provider_consents enable row level security;alter table bs_private.ai_provider_runs enable row level security;
revoke all on bs_private.ai_provider_consents,bs_private.ai_provider_runs from public,anon,authenticated,service_role;
create function public.bs_ai_provider_consent(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();s text:=p->>'scope';
begin
 if not coalesce(bs_private.founder_ai_owner(me),false) or s is null or s not in ('public','founder-private') or action is null or action not in ('status','accept','revoke')
 or exists(select from jsonb_object_keys(p) k where k not in ('scope','policy')) then raise exception 'PRIVATE_AI_DENIED';end if;
 perform pg_advisory_xact_lock(hashtextextended('ai-provider-consent:'||me::text||s,0));
 if action<>'status' then
  if p->>'policy' is distinct from 'openrouter-free-v1' then raise exception 'AI_CONSENT';end if;
  insert into bs_private.ai_provider_consents(member,scope,accepted) values(me,s,action='accept') on conflict(member,scope) do update set accepted=excluded.accepted,epoch=bs_private.ai_provider_consents.epoch+1;
  perform bs_private.audit_event('ai provider consent '||action,s,'{}');
 end if;
 return jsonb_build_object('scope',s,'policy','openrouter-free-v1','accepted',exists(select from bs_private.ai_provider_consents c where c.member=me and c.scope=s and c.accepted));
end $$;
create function public.bs_ai_provider_route(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;s text:=p->>'scope';rid uuid:=(p->>'id')::uuid;epoch_now bigint;chosen text:=p->>'provider';stage text:=p->>'stage';route bs_private.ai_provider_runs;
begin
 if not coalesce(bs_private.founder_ai_owner(me),false) or s is null or s not in ('public','founder-private') or action is null or action not in ('status','mark') then raise exception 'AI_DENIED';end if;
 if action='status' then return jsonb_build_object('accepted',exists(select from bs_private.ai_provider_consents c where c.member=me and c.scope=s and c.accepted),'policy','openrouter-free-v1');end if;
 if chosen is null or chosen not in ('Groq','OpenRouter') or stage is null or stage not in ('input','generation','output') then raise exception 'AI_DENIED';end if;
 if not exists(select from bs_private.ask_talia_posts a where a.id=rid and a.author=me and a.run=(p->>'run')::uuid and a.state='generating') then raise exception 'AI_DENIED';end if;
 if (s='founder-private') is distinct from exists(select from bs_private.founder_ai_posts a where a.id=rid and a.member=me)
  or exists(select from bs_private.project_ai_posts a where a.id=rid) or exists(select from bs_private.chat_ai_messages a where a.id=rid) then raise exception 'AI_DENIED';end if;
 if chosen='OpenRouter' then
  if p->>'model' is distinct from 'openai/gpt-oss-20b:free' then raise exception 'AI_DENIED';end if;
  perform pg_advisory_xact_lock(hashtextextended('ai-provider-consent:'||me::text||s,0));
  select c.epoch into epoch_now from bs_private.ai_provider_consents c where c.member=me and c.scope=s and c.accepted;
  if epoch_now is null then raise exception 'AI_CONSENT';end if;
 elsif p->>'model' is distinct from 'openai/gpt-oss-20b' then raise exception 'AI_DENIED';end if;
 select r.* into route from bs_private.ai_provider_runs r where r.id=rid for update;
 if found and (route.member<>me or route.scope<>s or (chosen='OpenRouter' and route.consent_epoch is not null and route.consent_epoch<>epoch_now)) then raise exception 'AI_CONSENT';end if;
 insert into bs_private.ai_provider_runs(id,member,scope,consent_epoch) values(rid,me,s,epoch_now) on conflict(id) do update set consent_epoch=coalesce(bs_private.ai_provider_runs.consent_epoch,excluded.consent_epoch);
 update bs_private.ai_provider_runs r set input_provider=case when stage='input' then chosen else r.input_provider end,
  generation_provider=case when stage='generation' then chosen else r.generation_provider end,output_provider=case when stage='output' then chosen else r.output_provider end,model=case when stage='generation' then p->>'model' else r.model end where r.id=rid;
 return 'true';
end $$;
create function bs_private.ai_provider_publication(who uuid,rid uuid) returns void language plpgsql set search_path='' as $$
declare route bs_private.ai_provider_runs;
begin
 select r.* into route from bs_private.ai_provider_runs r where r.id=rid and r.member=who;
 if not found or route.consent_epoch is null then return;end if;
 if not coalesce(bs_private.founder_ai_owner(who),false) then raise exception 'AI_DENIED';end if;
 perform pg_advisory_xact_lock(hashtextextended('ai-provider-consent:'||who::text||route.scope,0));
 if not exists(select from bs_private.ai_provider_consents c where c.member=who and c.scope=route.scope and c.accepted and c.epoch=route.consent_epoch) then raise exception 'AI_CONSENT';end if;
end $$;
create function bs_private.ai_provider_label(rid uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('input',r.input_provider,'generation',r.generation_provider,'output',r.output_provider,'model',r.model) from bs_private.ai_provider_runs r where r.id=rid
$$;
-- Preserve all private exchanges. The shared ledger's existing cleanup must not cascade into them.
do $core$
declare src text:=pg_get_functiondef('bs_private.bs_ask_talia_gate_v2(text,jsonb)'::regprocedure);
 old_cleanup text:='delete from bs_private.ask_talia_posts where created<now()-interval ''30 days'';';needle text:='update bs_private.ask_talia_posts set answer=p->>''answer'',output_screened=true';
begin
 if position(old_cleanup in src)=0 or position(needle in src)=0 or position('units not in (3,4)' in src)=0 then raise exception 'AI quota contract changed';end if;
 src:=replace(src,'units not in (3,4)','units not in (3,4,6)');
 src:=replace(src,old_cleanup,'delete from bs_private.ask_talia_posts a where a.created<now()-interval ''30 days'' and not exists(select from bs_private.founder_ai_posts f where f.id=a.id and f.question is not null);');
 src:=replace(src,needle,'perform bs_private.ai_provider_publication(me,rid); '||needle);execute src;
end $core$;
create function bs_private.founder_ai_memory(who uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('tutor',coalesce(s.tutor,false),'profile',coalesce(s.profile,''),'recap',coalesce(s.recap,''),'use_profile',coalesce(s.use_profile,false),'use_recap',coalesce(s.use_recap,false),'context_enabled',coalesce(s.context_enabled,true),'version',coalesce(s.memory_version,0)) from (select who as member) x left join bs_private.founder_ai_settings s using(member)
$$;
create function bs_private.founder_ai_context(who uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce((select jsonb_agg(m.value order by a.created,a.id,m.ord) from (
  select a.id,a.created,a.question,a.answer from bs_private.founder_ai_posts a join bs_private.founder_ai_settings s on s.member=a.member
  where a.member=who and s.context_enabled and a.created>s.context_after and a.complete and a.question is not null and a.answer is not null order by a.created desc,a.id desc limit 3)a
  cross join lateral (values(1,jsonb_build_object('role','user','content',left(a.question,600))),(2,jsonb_build_object('role','assistant','content',left(a.answer,900))))m(ord,value)),'[]')
$$;
create function bs_private.founder_ai_prompt(who uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('tutor',(m->>'tutor')::boolean,'profile',case when (m->>'use_profile')::boolean then m->>'profile' else '' end,'recap',case when (m->>'use_recap')::boolean then m->>'recap' else '' end,'version',(m->>'version')::bigint) from (select bs_private.founder_ai_memory(who) m)x
$$;
create or replace function public.bs_founder_ai(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();rid uuid:=(p->>'id')::uuid;setting bs_private.founder_ai_settings;memory jsonb;
begin
 if not coalesce(bs_private.founder_ai_owner(me),false) then raise exception 'PRIVATE_AI_DENIED';end if;
 if action is null or action not in ('status','list','accept','revoke','delete','clear','settings','save_learning','context_preview','clear_context','delete_profile','delete_recap','export')
  or jsonb_typeof(p) is distinct from 'object' or exists(select from jsonb_object_keys(p) k where k not in ('id','policy','tutor','profile','recap','use_profile','use_recap','context_enabled','expected_version')) then raise exception 'PRIVATE_AI_DENIED';end if;
 perform pg_advisory_xact_lock(hashtextextended('founder-private-ai:'||me::text,0));
 select s.* into setting from bs_private.founder_ai_settings s where s.member=me;memory:=bs_private.founder_ai_memory(me);
 if action='status' then return jsonb_build_object('owner',true,'policy','founder-private-ai-v2','accepted',coalesce(setting.accepted and setting.policy='founder-private-ai-v2',false));end if;
 if action='settings' then return memory;end if;
 if action='context_preview' then return jsonb_build_object('context',bs_private.founder_ai_context(me),'learning',bs_private.founder_ai_prompt(me));end if;
 if action in ('list','export') then return jsonb_build_object('accepted',coalesce(setting.accepted and setting.policy='founder-private-ai-v2',false),'policy','founder-private-ai-v2','learning',memory,
  'truncated',(select count(*)>60 from bs_private.founder_ai_posts a where a.member=me and a.complete and a.question is not null),
  'posts',coalesce((select jsonb_agg(x order by x.created,x.id) from (
   select a.id,a.question,a.answer,a.created,bs_private.ai_provider_label(a.id) as providers from bs_private.founder_ai_posts a where a.member=me and a.complete and a.question is not null and a.answer is not null order by a.created desc,a.id desc limit 60)x),'[]'));end if;
 if action in ('accept','revoke') then
  if p->>'policy' is distinct from 'founder-private-ai-v2' then raise exception 'AI_CONSENT';end if;
  insert into bs_private.founder_ai_settings(member,accepted,policy) values(me,action='accept','founder-private-ai-v2') on conflict(member) do update set accepted=excluded.accepted,policy=excluded.policy,epoch=bs_private.founder_ai_settings.epoch+1;
  if action='revoke' then perform bs_private.founder_ai_cancel(me);end if;
 elsif action='save_learning' then
  if (p->>'expected_version')::bigint is distinct from coalesce(setting.memory_version,0) then raise exception 'MEMORY_CONFLICT';end if;
  if p->>'profile' is null or p->>'recap' is null or length(p->>'profile')>1000 or length(p->>'recap')>1000 or octet_length(p->>'profile')>4000 or octet_length(p->>'recap')>4000
   or exists(select from unnest(array['tutor','use_profile','use_recap','context_enabled']) k where jsonb_typeof(p->k) is distinct from 'boolean') then raise exception 'MEMORY_INVALID';end if;
  perform bs_private.founder_ai_cancel(me);
  insert into bs_private.founder_ai_settings(member,policy) values(me,'founder-private-ai-v2') on conflict do nothing;
  update bs_private.founder_ai_settings s set tutor=(p->>'tutor')::boolean,profile=p->>'profile',recap=p->>'recap',use_profile=(p->>'use_profile')::boolean,use_recap=(p->>'use_recap')::boolean,context_enabled=(p->>'context_enabled')::boolean,epoch=s.epoch+1,memory_version=s.memory_version+1 where s.member=me;
 else
  if action='delete' and not exists(select from bs_private.founder_ai_posts a where a.id=rid and a.member=me) then raise exception 'PRIVATE_AI_DENIED';end if;
  perform bs_private.founder_ai_cancel(me);
  insert into bs_private.founder_ai_settings(member,policy) values(me,'founder-private-ai-v2') on conflict do nothing;
  -- Disable notes and reset future context without deleting the independently stored profile/recap.
  update bs_private.founder_ai_settings s set epoch=s.epoch+1,memory_version=s.memory_version+1,context_after=now(),use_profile=false,use_recap=false,
   profile=case when action='delete_profile' then '' else s.profile end,recap=case when action='delete_recap' then '' else s.recap end where s.member=me;
  if action in ('delete','clear') then
   update bs_private.founder_ai_posts a set question=null,answer=null,complete=false where a.member=me and (action='clear' or a.id=rid);
   update bs_private.ask_talia_posts l set state='deleted',question=null,answer=null where exists(select from bs_private.founder_ai_posts a where a.id=l.id and a.member=me and not a.complete);
  end if;
 end if;
 perform bs_private.audit_event('founder private ai '||action,coalesce(rid::text,'own-chat'),'{}');return 'true';
end $$;
-- Replace only the private gate's policy/context selection. All owner, epoch, quota and screening checks remain.
do $private$
declare src text:=pg_get_functiondef('public.bs_founder_ai_gate(text,jsonb)'::regprocedure);old_context text;
begin
 old_context:='select jsonb_build_array(jsonb_build_object(''role'',''user'',''content'',left(a.question,1000)),jsonb_build_object(''role'',''assistant'',''content'',left(a.answer,2000))) into context
   from bs_private.founder_ai_posts a where a.member=me and a.complete and a.question is not null and a.answer is not null order by a.created desc,a.id desc limit 1;';
 if position(old_context in src)=0 or position('founder-private-ai-v1' in src)=0 then raise exception 'Private context contract changed';end if;
 src:=replace(src,'founder-private-ai-v1','founder-private-ai-v2');src:=replace(src,old_context,'context:=bs_private.founder_ai_context(me);');
 src:=replace(src,'''context'',coalesce(context,''[]''))','''context'',coalesce(context,''[]''),''learning'',bs_private.founder_ai_prompt(me))');execute src;
end $private$;
-- Provider labels are metadata attached only to already-public replies.
do $public$
declare src text:=pg_get_functiondef('public.bs_ask_talia_public_v2(text,jsonb)'::regprocedure);needle text:='select id,alias,question,answer,published from bs_private.ask_talia_posts';
begin
 if position(needle in src)=0 then raise exception 'Public reply contract changed';end if;
 execute replace(src,needle,'select id,alias,question,answer,published,bs_private.ai_provider_label(id) as providers from bs_private.ask_talia_posts');
end $public$;
revoke all on function public.bs_ai_provider_consent(text,jsonb) from public,anon,service_role;grant execute on function public.bs_ai_provider_consent(text,jsonb) to authenticated;
revoke all on function public.bs_ai_provider_route(text,jsonb) from public,anon,authenticated;grant execute on function public.bs_ai_provider_route(text,jsonb) to service_role;
revoke all on function bs_private.ai_provider_publication(uuid,uuid),bs_private.ai_provider_label(uuid),bs_private.founder_ai_memory(uuid),bs_private.founder_ai_context(uuid),bs_private.founder_ai_prompt(uuid) from public,anon,authenticated,service_role;

-- Navigation text only; no expansion of AI/project permissions.
do $guide$
declare src text:=pg_get_functiondef('bs_private.ai_navigation(uuid,text,uuid)'::regprocedure);
begin
 if position('navigation-v3-20261229' in src)=0 then raise exception 'Navigation catalogue contract changed';end if;
 src:=replace(src,'navigation-v3-20261229','navigation-v4-20261230');
 src:=replace(src,'Verified adult founder only. Separate provider consent; no public/project history import.','Verified adult founder only. Private AI menu: Python tutor & continuity for deliberate profile/recap, context preview/reset, delete and export. Separate provider consent; no other chat imports. OpenRouter requires explicit scope consent and verified free configuration.');execute src;
end $guide$;
