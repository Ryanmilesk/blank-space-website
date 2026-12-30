-- Read-only deterministic lookups. No AI posts, grants, transcript access or provider calls.
create function public.bs_talia_facts(p jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();scope_name text:=p->>'scope';kind text:=p->>'query';pid uuid:=(p->>'project')::uuid;
 result jsonb;total bigint;done bigint;phase_name text;guide jsonb;catalogue jsonb;
begin
 if jsonb_typeof(p) is distinct from 'object' or exists(select from jsonb_object_keys(p) k where k not in ('scope','query','project'))
  or scope_name is null or scope_name not in ('public','general','private','project') or kind is null or kind not in ('public_count','joined_count','project_status','navigation')
  or not coalesce(bs_private.founder_ai_owner(me),false)
  or not exists(select from bs_private.ask_talia_config c where c.id and c.enabled and c.moderation_ready and c.automatic_enabled)
 then raise exception 'FACTS_DENIED';end if;
 if scope_name='project' then
  if not coalesce(bs_private.chat_ai_writer(me,'project',pid),false) then raise exception 'FACTS_DENIED';end if;
  if not bs_private.chat_ai_consent(me,'project',pid) then raise exception 'AI_CONSENT';end if;
  if kind not in ('project_status','navigation') then raise exception 'FACTS_DENIED';end if;
 elsif pid is not null then raise exception 'FACTS_DENIED';
 elsif scope_name='general' then
  if not coalesce(bs_private.chat_ai_writer(me,'general',null),false) then raise exception 'FACTS_DENIED';end if;
  if not bs_private.chat_ai_consent(me,'general',null) then raise exception 'AI_CONSENT';end if;
 elsif scope_name='private' then
  if not exists(select from bs_private.founder_ai_settings s where s.member=me and s.accepted and s.policy='founder-private-ai-v2') then raise exception 'AI_CONSENT';end if;
 else
  if not exists(select from bs_private.ask_talia_consents c where c.member=me and c.scope='public' and c.policy='ask-talia-public-v2' and c.revoked_at is null) then raise exception 'AI_CONSENT';end if;
 end if;
 if scope_name in ('public','general') and kind not in ('public_count','navigation') then raise exception 'FACTS_DENIED';end if;
 if kind='public_count' then
  -- Count exactly the current guest catalogue, including its existing bounded
  -- visibility filter. Never count private workspaces or infer their existence.
  catalogue:=public.bs_guest_catalogue();
  if jsonb_typeof(catalogue->'posts') is distinct from 'array' then raise exception 'FACTS_UNKNOWN';end if;
  select count(*) into total from jsonb_array_elements(catalogue->'posts') x where x->>'kind'='project' and not coalesce((x->>'exhibition')::boolean,false);
  result:=jsonb_build_object('count',total,'source','index.html#public-projects');
 elsif kind='joined_count' and scope_name='private' then
  -- Same access predicate as My Projects; omit archived work for the active count.
  select count(*) into total from bs_private.projects r join bs_private.team t on t.project=r.id
   join public.bs_members m on m.id=r.lead
   where t.member=me and t.status='Joined' and bs_private.builder_ok(me) and bs_private.team_clear(r.id,me)
    and bs_private.enabled('workspaces') and bs_private.enabled('project') and not m.suspended
    and r.phase not in ('Review','Declined','Archived');
  result:=jsonb_build_object('count',total,'source','dashboard.html#my_projects');
 elsif kind='project_status' and scope_name='project' then
  select r.phase into phase_name from bs_private.projects r where r.id=pid;
  select count(*),count(*) filter(where w.state='Done') into total,done from bs_private.work w
   where w.project=pid and w.kind='Task' and bs_private.allowed(w.author);
  result:=jsonb_build_object('phase',phase_name,'total',total,'completed',done,'source','dashboard.html#workspaces/'||pid||'/board');
 elsif kind='navigation' then
  guide:=bs_private.ai_navigation(me,case when scope_name='general' then 'public' else scope_name end,pid);
  result:=jsonb_build_object('guide',guide,'source','https://github.com/Ryanmilesk/blank-space-website/blob/main/ADMIN_GUIDE.md');
 else raise exception 'FACTS_DENIED';end if;
 return result||jsonb_build_object('version','site-facts-v1','scope',scope_name,'query',kind,'project',pid,'as_of',statement_timestamp());
end $$;
revoke all on function public.bs_talia_facts(jsonb) from public,anon,service_role;
grant execute on function public.bs_talia_facts(jsonb) to authenticated;
