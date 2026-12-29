-- Stormbound-only pilot. No account creation, lead replacement or activation/grants.
create table bs_private.stormbound_access(
 member uuid primary key references public.bs_members on delete cascade,
 project uuid not null references bs_private.projects on delete cascade,
 active boolean not null default false, prior_code_admin boolean not null,
 check(member='24388da0-736c-4bbd-887c-d19c1ddace07' and project='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a')
);
create table bs_private.project_ai_consent(
 project uuid references bs_private.projects on delete cascade,member uuid references public.bs_members on delete cascade,
 policy text not null check(policy='stormbound-ai-v1'),accepted boolean not null default false,primary key(project,member)
);
create table bs_private.project_ai_posts(
 id uuid primary key references bs_private.ask_talia_posts on delete cascade,
 project uuid not null references bs_private.projects on delete cascade,author uuid not null references public.bs_members on delete cascade,
 question text check(length(question) between 1 and 2000),answer text check(length(answer) between 1 and 3000),
 published boolean not null default false,created timestamptz not null default now()
);
create table bs_private.project_ai_reports(
 post uuid references bs_private.project_ai_posts on delete cascade,reporter uuid references public.bs_members on delete cascade,
 reason text not null check(length(reason) between 8 and 500),primary key(post,reporter)
);
alter table bs_private.project_ai_reports enable row level security;
alter table bs_private.stormbound_access enable row level security;
alter table bs_private.project_ai_consent enable row level security;
alter table bs_private.project_ai_posts enable row level security;
revoke all on bs_private.stormbound_access,bs_private.project_ai_consent,bs_private.project_ai_posts,bs_private.project_ai_reports from public,anon,authenticated,service_role;

create function bs_private.project_ai_member(pid uuid,who uuid) returns boolean language sql stable set search_path='' as $$
 select pid='d3f5be8d-84a4-4b3a-a7f2-8c9781f5473a' and coalesce(bs_private.builder_ok(who),false)
 and bs_private.team_clear(pid,who) and exists(select from bs_private.projects p join public.bs_members m on m.id=p.lead
 where p.id=pid and p.phase not in ('Review','Declined') and not m.suspended)
 and exists(select from bs_private.team t where t.project=pid and t.member=who and t.status='Joined')
$$;
create function bs_private.stormbound_requester(pid uuid,who uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(bs_private.project_ai_member(pid,who),false) and who='24388da0-736c-4bbd-887c-d19c1ddace07'
 and exists(select from bs_private.admins a where a.id=who and a.is_leader) and bs_private.ask_talia_adult(who)
 and exists(select from bs_private.projects p where p.id=pid and p.phase not in ('Archived','Review','Declined'))
$$;
create function bs_private.stormbound_manager(pid uuid,who uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce(bs_private.project_ai_member(pid,who),false) and exists(select from bs_private.stormbound_access a where a.project=pid and a.member=who and a.active)
$$;
create function public.bs_stormbound_access(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare pid uuid:=(p->>'project')::uuid;me uuid:=auth.uid();previous boolean;
begin
 if not coalesce(bs_private.stormbound_requester(pid,me),false) then raise exception 'PROJECT_AI_DENIED';end if;
 if action='status' then return jsonb_build_object('board_admin',bs_private.stormbound_manager(pid,me),'code_admin',(select t.code_admin from bs_private.team t where t.project=pid and t.member=me));end if;
 if action is null or action not in ('grant','revoke') then raise exception 'PROJECT_AI_DENIED';end if;
 if not coalesce(public.bs_is_leader(),false) or not coalesce(bs_private.control_fresh_mfa(),false) then raise exception 'CC_MFA_REQUIRED';end if;
 perform 1 from bs_private.team t where t.project=pid and t.member=me and t.status='Joined' for update;
 if not found then raise exception 'PROJECT_AI_DENIED';end if;
 if action='grant' then
  select t.code_admin into previous from bs_private.team t where t.project=pid and t.member=me;
  insert into bs_private.stormbound_access(member,project,active,prior_code_admin) values(me,pid,true,previous)
   on conflict(member) do update set active=true,prior_code_admin=case when not bs_private.stormbound_access.active then excluded.prior_code_admin else bs_private.stormbound_access.prior_code_admin end;
  update bs_private.team set code_admin=true where project=pid and member=me;
 else
  update bs_private.team set code_admin=a.prior_code_admin from bs_private.stormbound_access a where a.member=me and a.active and bs_private.team.project=pid and bs_private.team.member=me;
  update bs_private.stormbound_access set active=false where member=me;
 end if;
 perform bs_private.audit_event('stormbound board/code '||action,pid::text,jsonb_build_object('member',me));return 'true';
end $$;
-- Removing membership revokes the scoped board grant; existing code-admin trigger remains intact.
create function bs_private.stormbound_removed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then update bs_private.stormbound_access set active=false where project=old.project and member=old.member;
 elsif new.status<>'Joined' then update bs_private.stormbound_access set active=false where project=new.project and member=new.member;end if;
 return null;
end $$;
create trigger stormbound_removed after update or delete on bs_private.team for each row execute function bs_private.stormbound_removed();

-- Extend only task-management checks in the reviewed current RPC. Team/lead powers stay unchanged.
do $patch$
declare src text:=pg_get_functiondef('public.bs_collab(text,jsonb)'::regprocedure);needle text;
begin
 foreach needle in array array['lead_ok boolean;', 'r.lead=me as owner', 'lead_ok:=coalesce(pr.lead=me,false);', '(not lead_ok or not exists', 'action=''assign'' and lead_ok', '(lead_ok or task.assigned=me)', 'action=''verify'' and lead_ok'] loop
  if (length(src)-length(replace(src,needle,'')))/length(needle)<>1 then raise exception 'Collaboration contract changed: inspect before applying';end if;
 end loop;
 src:=replace(src,'lead_ok boolean;','lead_ok boolean; board_ok boolean;');
 src:=replace(src,'r.lead=me as owner','r.lead=me as owner,bs_private.stormbound_manager(r.id,me) as board_admin');
 src:=replace(src,'lead_ok:=coalesce(pr.lead=me,false);','lead_ok:=coalesce(pr.lead=me,false); board_ok:=lead_ok or bs_private.stormbound_manager(pid,me);');
 src:=replace(src,'(not lead_ok or not exists','(not board_ok or not exists');
 src:=replace(src,'action=''assign'' and lead_ok','action=''assign'' and board_ok');
 src:=replace(src,'(lead_ok or task.assigned=me)','(board_ok or task.assigned=me)');
 src:=replace(src,'action=''verify'' and lead_ok','action=''verify'' and board_ok');
 execute src;
end $patch$;

create function public.bs_project_talia(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare pid uuid:=(p->>'project')::uuid;me uuid:=auth.uid();rid uuid:=(p->>'id')::uuid;why text:=trim(p->>'reason');
begin
 perform bs_private.require_feature('workspaces');perform bs_private.require_feature('project');
 if not coalesce(bs_private.project_ai_member(pid,me),false) then raise exception 'PROJECT_AI_DENIED';end if;
 if action='list' then return jsonb_build_object('requester',bs_private.stormbound_requester(pid,me),
  'consented',exists(select from bs_private.project_ai_consent c where c.project=pid and c.member=me and c.policy='stormbound-ai-v1' and c.accepted),
  'posts',coalesce((select jsonb_agg(x order by x.created) from (select a.id,a.question,a.answer,a.created,a.author=me as mine from bs_private.project_ai_posts a where a.project=pid and a.published and bs_private.allowed(a.author) order by a.created desc limit 20)x),'[]'));end if;
 if action in ('accept','revoke') then
  if not coalesce(bs_private.stormbound_requester(pid,me),false) or p->>'policy' is distinct from 'stormbound-ai-v1' then raise exception 'PROJECT_AI_DENIED';end if;
  perform pg_advisory_xact_lock(hashtextextended('project-ai-consent:'||pid::text||me::text,0));
  insert into bs_private.project_ai_consent values(pid,me,'stormbound-ai-v1',action='accept') on conflict(project,member) do update set accepted=excluded.accepted;
 elsif action='delete' then
  update bs_private.project_ai_posts a set question=null,answer=null,published=false where a.id=rid and a.project=pid and a.author=me;
  if not found then raise exception 'PROJECT_AI_DENIED';end if;
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=rid and state<>'generating';
 elsif action='report' then
  if why is null or length(why) not between 8 and 500 or not exists(select from bs_private.project_ai_posts a where a.id=rid and a.project=pid and a.published and bs_private.allowed(a.author)) then raise exception 'PROJECT_AI_DENIED';end if;
  if (select count(*) from bs_private.ask_talia_reports r where r.reporter=me and r.created>now()-interval '1 day')>=10 then raise exception 'Report limit reached';end if;
  perform bs_private.rate_limit('ask talia report','10 seconds');
  insert into bs_private.project_ai_reports values(rid,me,why) on conflict do nothing;
  update bs_private.ask_talia_posts set state='failed',error_code='project_report' where id=rid;
  insert into bs_private.ask_talia_reports values(rid,me,'Project-scoped AI report. Private content requires authorized project access.',now()) on conflict do nothing;
 else raise exception 'PROJECT_AI_DENIED';end if;
 perform bs_private.audit_event('project ai '||action,pid::text,jsonb_build_object('post',rid));return 'true';
end $$;

-- Service-only adapter reuses the exact screened, single-flight, free-pilot quota engine.
-- That engine stores ONLY a null-content ledger. Private Q/A never enters public AI storage.
create function public.bs_project_talia_gate(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare pid uuid:=(p->>'project')::uuid;me uuid:=(p->>'member')::uuid;rid uuid:=(p->>'id')::uuid;result jsonb;item bs_private.project_ai_posts;
begin
 if action is null or action not in ('status','begin','attempt','input','complete','fail') then raise exception 'PROJECT_AI_DENIED';end if;
 perform bs_private.require_feature('workspaces');perform bs_private.require_feature('project');
 -- Cleanup is bound to the original author/run by the underlying gate even after removal/revocation.
 if action<>'fail' then
  if not coalesce(bs_private.stormbound_requester(pid,me),false) then raise exception 'PROJECT_AI_DENIED';end if;
  if action='status' then return bs_private.bs_ask_talia_gate_v2('status',p);end if;
  perform pg_advisory_xact_lock(hashtextextended('project-ai-consent:'||pid::text||me::text,0));
  if not exists(select from bs_private.project_ai_consent c where c.project=pid and c.member=me and c.policy='stormbound-ai-v1' and c.accepted) then raise exception 'AI_CONSENT';end if;
 end if;
 if action='begin' then
  if p->>'consent' is distinct from 'stormbound-ai-v1' or p->>'question' is null or length(trim(p->>'question')) not between 1 and 2000 then raise exception 'AI_CONSENT';end if;
  result:=bs_private.bs_ask_talia_gate_v2(action,p||jsonb_build_object('consent','ask-talia-public-v2','question','Project-scoped assistance'));
  insert into bs_private.project_ai_posts(id,project,author,question) values(rid,pid,me,p->>'question');
  update bs_private.ask_talia_posts set question=null where id=rid;
  return result;
 end if;
 select a.* into item from bs_private.project_ai_posts a where a.id=rid and a.project=pid and a.author=me for update;
 if not found or (item.question is null and action<>'fail') then raise exception 'PROJECT_AI_DENIED';end if;
 result:=bs_private.bs_ask_talia_gate_v2(action,case when action='complete' then p||jsonb_build_object('answer','Project-scoped response') else p end);
 if action='complete' then
  if length(p->>'answer') not between 1 and 3000 or p->>'answer' is null then raise exception 'AI_DENIED';end if;
  update bs_private.project_ai_posts set answer=p->>'answer',published=true where id=rid;
  update bs_private.ask_talia_posts set state='deleted',question=null,answer=null where id=rid;
 elsif action='fail' then update bs_private.project_ai_posts set question=null,answer=null,published=false where id=rid;end if;
 return result;
end $$;
revoke all on function bs_private.project_ai_member(uuid,uuid),bs_private.stormbound_requester(uuid,uuid),bs_private.stormbound_manager(uuid,uuid),bs_private.stormbound_removed() from public,anon,authenticated,service_role;
revoke all on function public.bs_stormbound_access(text,jsonb),public.bs_project_talia(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_stormbound_access(text,jsonb),public.bs_project_talia(text,jsonb) to authenticated;
revoke all on function public.bs_project_talia_gate(text,jsonb) from public,anon,authenticated;
grant execute on function public.bs_project_talia_gate(text,jsonb) to service_role;
