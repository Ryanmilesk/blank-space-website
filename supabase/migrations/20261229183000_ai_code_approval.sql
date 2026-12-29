-- Advisory AI only. Actual shared-code writes remain authenticated human actions.
create table bs_private.code_candidates(
 id uuid primary key default gen_random_uuid(),project uuid not null references bs_private.projects on delete cascade,
 author uuid not null references public.bs_members on delete cascade,
 filename text not null default 'main.py' check(filename='main.py'),base_revision integer not null,
 first_line integer not null,last_line integer not null,request text check(octet_length(request)<=2000),
 after_body text check(octet_length(after_body)<=65536),summary text check(length(summary)<=240),
 state text not null default 'prepared' check(state in ('prepared','ready','merged','rejected','failed')),
 merged_revision integer,rollback_revision integer,created timestamptz not null default now(),expires timestamptz not null default now()+interval '1 day',
 foreign key(project,base_revision) references bs_private.project_code_versions on delete cascade,
 foreign key(project,merged_revision) references bs_private.project_code_versions on delete cascade,
 foreign key(project,rollback_revision) references bs_private.project_code_versions on delete cascade,
 check(project='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a' and author='24388da0-736c-4bbd-887c-d19c1ddace07')
);
alter table bs_private.code_candidates enable row level security;
revoke all on bs_private.code_candidates from public,anon,authenticated,service_role;
create function bs_private.code_candidate_editor(pid uuid,who uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(bs_private.stormbound_requester(pid,who),false) and bs_private.stormbound_manager(pid,who)
 and exists(select from bs_private.team t where t.project=pid and t.member=who and t.status='Joined' and t.code_admin)
$$;
create function bs_private.code_lines(source text) returns text[] language sql immutable set search_path='' as $$
 select coalesce(array_agg(x[1]),array[]::text[]) from regexp_matches(source,E'([^\\r\\n]*(?:\\r\\n|\\r|\\n)|[^\\r\\n]+$)','g') x
$$;
create function public.bs_code_candidate(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();pid uuid:=(p->>'project')::uuid;rid uuid:=(p->>'id')::uuid;item bs_private.code_candidates;
 current_version integer;source text;lines text[];selected text;request_text text;first_n integer;last_n integer;saved jsonb;consented boolean;
begin
 perform bs_private.require_feature('workspaces');perform bs_private.require_feature('project');
 if not coalesce(bs_private.code_candidate_editor(pid,me),false) then raise exception 'AI_CODE_DENIED';end if;
 if action is null or action not in ('status','list','get','prepare','approve','reject','rollback') or jsonb_typeof(p) is distinct from 'object'
 or exists(select from jsonb_object_keys(p) k where k not in ('project','id','filename','revision','first_line','last_line','instruction','own_code','approved')) then raise exception 'AI_CODE_DENIED';end if;
 if p ? 'filename' and p->>'filename' is distinct from 'main.py' then raise exception 'AI_CODE_DENIED';end if;
 select exists(select from bs_private.project_ai_consent c where c.project=pid and c.member=me and c.policy='stormbound-ai-v1' and c.accepted) into consented;
 if action='status' then return jsonb_build_object('consented',consented,'fresh_mfa',bs_private.control_fresh_mfa(),'filename','main.py');end if;
 if action='list' then return coalesce((select jsonb_agg(x order by x.created desc) from (
  select c.id,c.filename,c.base_revision,c.state,c.merged_revision,c.rollback_revision,c.created from bs_private.code_candidates c where c.project=pid and c.author=me order by c.created desc limit 10)x),'[]');end if;
 -- Same project-row lock as the existing save API serializes merges against all manual edits.
 perform 1 from bs_private.projects r where r.id=pid for update;
 if not coalesce(bs_private.code_candidate_editor(pid,me),false) then raise exception 'AI_CODE_DENIED';end if;
 select coalesce(max(v.revision),0) into current_version from bs_private.project_code_versions v where v.project=pid;
 if action='prepare' then
  if not coalesce(bs_private.control_fresh_mfa(),false) then raise exception 'CC_MFA_REQUIRED';end if;
  if not consented then raise exception 'AI_CONSENT';end if;
  if p->'own_code' is distinct from 'true'::jsonb or p->>'revision' is null or current_version=0 or current_version<>(p->>'revision')::integer then raise exception 'AI_CODE_STALE';end if;
  select v.body into source from bs_private.project_code_versions v where v.project=pid and v.revision=current_version;
  lines:=bs_private.code_lines(source);first_n:=(p->>'first_line')::integer;last_n:=(p->>'last_line')::integer;
  if first_n is null or last_n is null or first_n<1 or last_n<first_n or last_n>cardinality(lines) or length(trim(p->>'instruction')) not between 1 and 400 or p->>'instruction' is null then raise exception 'AI_CODE_SELECTION';end if;
  selected:=array_to_string(lines[first_n:last_n],'');
  request_text:=jsonb_build_object('instruction',trim(p->>'instruction'),'selected_python',selected)::text;
  if octet_length(request_text)>2000 or length(selected)>1200 or selected='' then raise exception 'AI_CODE_SELECTION';end if;
  perform bs_private.rate_limit('AI code prepare','3 seconds');
  insert into bs_private.code_candidates(project,author,base_revision,first_line,last_line,request) values(pid,me,current_version,first_n,last_n,request_text) returning id into rid;
  perform bs_private.audit_event('AI code prepare',pid::text,jsonb_build_object('candidate',rid,'revision',current_version));
  return jsonb_build_object('id',rid,'filename','main.py','revision',current_version,'request',request_text);
 end if;
 select c.* into item from bs_private.code_candidates c where c.id=rid and c.project=pid and c.author=me for update;
 if not found then raise exception 'AI_CODE_DENIED';end if;
 select v.body into source from bs_private.project_code_versions v where v.project=pid and v.revision=item.base_revision;
 if action='get' then return jsonb_build_object('id',item.id,'filename',item.filename,'base_revision',item.base_revision,'current_revision',current_version,
  'state',item.state,'summary',item.summary,'before',source,'after',item.after_body,'merged_revision',item.merged_revision,'rollback_revision',item.rollback_revision,
  'can_approve',item.state='ready' and current_version=item.base_revision and item.expires>now() and consented and exists(select from bs_private.project_ai_posts a where a.id=rid and a.published and a.question is not null));end if;
 if action='reject' and item.state in ('prepared','ready') then
  update bs_private.code_candidates set state='rejected',request=null,after_body=null where id=rid;
  perform bs_private.audit_event('AI code reject',pid::text,jsonb_build_object('candidate',rid));return 'true';
 end if;
 if action not in ('approve','rollback') or p->'approved' is distinct from 'true'::jsonb then raise exception 'AI_CODE_APPROVAL_REQUIRED';end if;
 if not coalesce(bs_private.control_fresh_mfa(),false) then raise exception 'CC_MFA_REQUIRED';end if;
 if action='approve' then
  if item.state<>'ready' then raise exception 'AI_CODE_DUPLICATE';end if;
  if not consented then raise exception 'AI_CONSENT';end if;
  perform 1 from bs_private.project_ai_posts a where a.id=rid and a.published and a.question is not null for update;
  if not found then raise exception 'AI_CONSENT';end if;
  if item.base_revision<>current_version or item.expires<=now() then raise exception 'AI_CODE_STALE';end if;
  if item.after_body is null then raise exception 'AI_CODE_DENIED';end if;
  saved:=public.bs_project_code('save',jsonb_build_object('project',pid,'expected_revision',item.base_revision,'body',item.after_body));
  update bs_private.code_candidates set state='merged',merged_revision=(saved->>'revision')::integer where id=rid;
 else
  if item.state<>'merged' or item.rollback_revision is not null then raise exception 'AI_CODE_DUPLICATE';end if;
  if item.merged_revision<>current_version then raise exception 'AI_CODE_STALE';end if;
  saved:=public.bs_project_code('save',jsonb_build_object('project',pid,'expected_revision',current_version,'body',source));
  update bs_private.code_candidates set rollback_revision=(saved->>'revision')::integer where id=rid;
 end if;
 perform bs_private.audit_event('AI code '||action,pid::text,jsonb_build_object('candidate',rid,'base_revision',item.base_revision,'revision',saved->'revision','actor',me));
 return saved;
end $$;
create function public.bs_code_candidate_gate(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=(p->>'member')::uuid;pid uuid:=(p->>'project')::uuid;rid uuid:=(p->>'id')::uuid;item bs_private.code_candidates;answer jsonb;source text;lines text[];after_text text;result jsonb;
begin
 if action is null or action not in ('status','begin','attempt','input','complete','fail') then raise exception 'AI_CODE_DENIED';end if;
 if action<>'fail' and not coalesce(bs_private.code_candidate_editor(pid,me),false) then raise exception 'AI_CODE_DENIED';end if;
 select c.* into item from bs_private.code_candidates c where c.id=rid and c.project=pid and c.author=me for update;
 if not found then raise exception 'AI_CODE_DENIED';end if;
 if action<>'fail' and (item.state<>'prepared' or item.created<now()-interval '10 minutes' or item.expires<=now()) then raise exception 'AI_CODE_DUPLICATE';end if;
 if action='begin' and p->>'question' is distinct from item.request then raise exception 'AI_CODE_DENIED';end if;
 if action='complete' then
  answer:=(p->>'answer')::jsonb;
  if jsonb_typeof(answer) is distinct from 'object' or (select count(*) from jsonb_object_keys(answer))<>2 or not(answer ? 'replacement' and answer ? 'summary')
    or jsonb_typeof(answer->'replacement') is distinct from 'string' or jsonb_typeof(answer->'summary') is distinct from 'string'
    or length(answer->>'replacement')>1800 or length(answer->>'summary') not between 1 and 240 then raise exception 'AI_CODE_DENIED';end if;
  select v.body into source from bs_private.project_code_versions v where v.project=pid and v.revision=item.base_revision;
  lines:=bs_private.code_lines(source);
  after_text:=coalesce(array_to_string(lines[1:item.first_line-1],''),'')||(answer->>'replacement')||coalesce(array_to_string(lines[item.last_line+1:cardinality(lines)],''),'');
  if after_text=source or octet_length(after_text)>65536 then raise exception 'AI_CODE_SELECTION';end if;
 end if;
 -- Existing project consent, identity/age, moderation stages, quotas and run tokens remain authoritative.
 result:=public.bs_project_talia_gate(action,p);
 if action='complete' then update bs_private.code_candidates set after_body=after_text,summary=answer->>'summary',state='ready' where id=rid;
 elsif action='fail' then update bs_private.code_candidates set state='failed',request=null,after_body=null where id=rid and state='prepared';end if;
 return result;
end $$;
revoke all on function bs_private.code_candidate_editor(uuid,uuid),bs_private.code_lines(text) from public,anon,authenticated,service_role;
revoke all on function public.bs_code_candidate(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_code_candidate(text,jsonb) to authenticated;
revoke all on function public.bs_code_candidate_gate(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_code_candidate_gate(text,jsonb) to service_role;

-- Versioned, non-sensitive UI knowledge. Never reads tasks, files, messages or secrets.
create function bs_private.ai_navigation(who uuid,scope text,pid uuid default null) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare entries jsonb:='[]';founder boolean;pilot uuid:='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a';
begin
 if not coalesce(bs_private.activity_eligible(who,false),false) or scope is null or scope not in ('public','private','project') then raise exception 'AI_DENIED';end if;
 founder:=exists(select from bs_private.admins a where a.id=who and a.is_leader);
 if scope='private' and not(founder and who='24388da0-736c-4bbd-887c-d19c1ddace07' and bs_private.ask_talia_adult(who)) then raise exception 'AI_DENIED';end if;
 if scope='project' and not coalesce(bs_private.project_ai_member(pid,who),false) then raise exception 'AI_DENIED';end if;
 entries:=jsonb_build_array(
  jsonb_build_object('title','Home','href','dashboard.html#home','steps','Signed-in overview and joined project cards.'),
  jsonb_build_object('title','Community','href','dashboard.html#community_hub','steps','Open General chat, Voice rooms or Messages when enabled.'),
  jsonb_build_object('title','blank.play','href','dashboard.html#play','steps','Game catalogue; available modes and lobbies are shown there.'),jsonb_build_object('title','My profile','href','profile.html','steps','Edit your own identity; customization uses inventory and existing owned cosmetics.'));
 if bs_private.enabled('chat') then entries:=entries||jsonb_build_array(jsonb_build_object('title','General chat','href','community.html#chat','steps','Member text chat; posting requires account permissions.'));end if;
 if bs_private.enabled('chat') and bs_private.enabled('voice_rooms') then entries:=entries||jsonb_build_array(jsonb_build_object('title','Voice rooms','href','community.html#rooms','steps','Choose an eligible room and explicitly join; microphone consent applies.'));end if;
 if bs_private.enabled('direct_messages') then entries:=entries||jsonb_build_array(jsonb_build_object('title','Messages','href','dashboard.html#messages','steps','Opt in and accept a request before exchanging private text.'));end if;
 if bs_private.enabled('shop') then entries:=entries||jsonb_build_array(jsonb_build_object('title','Bits Shop','href','dashboard.html#shop','steps','Browse cosmetics; purchases/equipping use existing member controls.'));end if;
 if bs_private.enabled('learning') then entries:=entries||jsonb_build_array(jsonb_build_object('title','Learning','href','dashboard.html#learning','steps','Learning resources and existing course progress.'));end if;
 if bs_private.enabled('workspaces') and bs_private.enabled('project') then
  entries:=entries||jsonb_build_array(jsonb_build_object('title','My Projects','href','dashboard.html#my_projects','steps','Open a joined Board/Workspace. Board phases show tasks; authorized managers assign tasks. Discussions are longer updates; Chat is project-only.'));
  if founder then entries:=entries||jsonb_build_array(jsonb_build_object('title','Proposal approvals','href','dashboard.html#workspaces','steps','Project teams: choose View → Review, open the exact proposal, then use its authorized approval controls. Bell alerts deep-link to requested actions. No automatic approvals.'));end if;
 end if;
 if founder or exists(select from bs_private.control_operator o where o.member=who) then entries:=entries||jsonb_build_array(jsonb_build_object('title','Control Center','href','control-center.html','steps','Founder entry or designated operator setup. Privileged reads/actions require active operator assignment and fresh MFA; this guide grants no rights.'));end if;
 if founder and who='24388da0-736c-4bbd-887c-d19c1ddace07' and bs_private.ask_talia_adult(who) then entries:=entries||jsonb_build_array(jsonb_build_object('title','Private Talia AI','href','ask-talia.html?private=1','steps','Verified adult founder only. Separate provider consent; no public/project history import.'));end if;
 if scope<>'public' and bs_private.enabled('workspaces') and bs_private.enabled('project') and bs_private.project_ai_member(pilot,who) then
  entries:=entries||jsonb_build_array(jsonb_build_object('title','Stormbound Board','href','dashboard.html#workspaces/'||pilot||'/board','steps','Board shows phase tasks. Authorized managers use a task’s Assignment → Assign → Update, or Add task → Assign to → Share with team. Others use only their allowed claim/status actions; AI never completes tasks.'),jsonb_build_object('title','Stormbound code & AI review','href','dashboard.html#workspaces/'||pilot||'/code','steps',case when bs_private.code_candidate_editor(pilot,who) then 'Notes & files → Shared code → Talia AI code changes. Select own lines, preview, generate a candidate, review exact before/after, then Approve & merge with fresh MFA. Reject changes no code; nothing is executed.' else 'Notes & files shows the shared code for reading/copy/download. The Ryan-only AI merge pilot additionally requires his active scoped board/code grant and fresh MFA; use his project permissions panel on Board when eligible.' end));
 end if;
 if founder then entries:=entries||jsonb_build_array(jsonb_build_object('title','Founder guide','href','guidelines.html#ai-navigation','steps','Reviewed navigation summary and link to the full ADMIN_GUIDE; no document is fetched as model context.'));end if;
 return jsonb_build_object('version','navigation-v1-20261229','entries',entries);
end $$;
create function public.bs_ai_help(p jsonb default '{}') returns jsonb language sql stable security definer set search_path='' as $$
 select bs_private.ai_navigation(auth.uid(),coalesce(p->>'scope','public'),(p->>'project')::uuid)
$$;
create function public.bs_ai_navigation(p jsonb) returns jsonb language sql stable security definer set search_path='' as $$
 select bs_private.ai_navigation((p->>'member')::uuid,p->>'scope',(p->>'project')::uuid)
$$;
revoke all on function bs_private.ai_navigation(uuid,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.bs_ai_help(jsonb) from public,anon,service_role;
grant execute on function public.bs_ai_help(jsonb) to authenticated;
revoke all on function public.bs_ai_navigation(jsonb) from public,anon,authenticated;
grant execute on function public.bs_ai_navigation(jsonb) to service_role;
