-- Presentation receipts only: no new decision/approval authority.
create table bs_private.quick_approval_receipts(
 recipient uuid not null references public.bs_members on delete cascade,
 event_key text not null check(length(event_key)=32),presented timestamptz not null default now(),
 primary key(recipient,event_key)
);
alter table bs_private.quick_approval_receipts enable row level security;
revoke all on bs_private.quick_approval_receipts from public,anon,authenticated,service_role;
create function bs_private.quick_approval_queue(who uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if who is distinct from auth.uid() or not coalesce(bs_private.active_member(),false) or not coalesce(bs_private.verified(),false)
  or not coalesce(public.bs_is_leader(),false) then raise exception 'QA_DENIED';end if;
 if not exists(select from bs_private.preferences p where p.id=who and p.alerts) then return '{"enabled":false,"items":[],"pending":0}';end if;
 with project_requests as (
  select distinct on (a.project,a.kind,a.task,a.member) a.*,p.name,p.lead,p.phase,w.title,
   case when a.kind='application' then a.member when a.kind='task_review' then w.assigned else p.lead end as requester
  from bs_private.proposal_alerts a join bs_private.projects p on p.id=a.project
  left join bs_private.work w on w.id=a.task and w.project=p.id
  where a.recipient=who and a.kind in ('proposal','launch','application','invite','task_review')
   and bs_private.builder_ok(who) and bs_private.enabled('workspaces') and bs_private.enabled('project') and bs_private.team_clear(p.id,who)
   and bs_private.allowed(p.lead) and exists(select from public.bs_members m where m.id=p.lead and not m.suspended)
   and case a.kind when 'proposal' then public.bs_is_admin() and p.phase='Review'
    when 'launch' then public.bs_is_admin() and p.phase='Launch review'
    when 'application' then p.lead=who and a.member<>who and exists(select from bs_private.team t where t.project=p.id and t.member=who and t.status='Joined') and p.recruitment='Apply' and p.phase not in ('Review','Declined','Archived')
     and exists(select from bs_private.team t where t.project=p.id and t.member=a.member and t.status='Applied' and bs_private.allowed(t.member) and bs_private.builder_ok(t.member) and bs_private.team_clear(p.id,t.member))
    when 'invite' then p.phase not in ('Review','Declined','Archived') and p.recruitment<>'Closed'
     and exists(select from bs_private.team t where t.project=p.id and t.member=who and t.status='Invited')
    when 'task_review' then p.lead=who and p.phase not in ('Review','Declined','Archived') and w.kind='Task' and w.state='Done' and w.reviewer is null
     and w.assigned is not null and w.assigned<>who and bs_private.allowed(w.author)
     and exists(select from bs_private.team t where t.project=p.id and t.member=who and t.status='Joined') else false end
  order by a.project,a.kind,a.task,a.member,a.stamp desc
 ), pending as (
  select md5('project:'||r.project||':'||r.event_key) as key,r.stamp,
   case r.kind when 'proposal' then 'Project proposal' when 'launch' then 'Project launch' when 'application' then 'Team application' when 'invite' then 'Team invitation' else 'Task verification' end as type,
   left(case when m.discoverable or m.id=who then coalesce(nullif(m.display_name,''),m.username) else 'Project member' end,80) as requester,
   left(case when r.kind='task_review' then r.title||' · '||r.name else r.name end,160) as title,
   case r.kind when 'proposal' then 'Approve team formation or decline this proposal.' when 'launch' then 'Approve launch status or return it to testing. Public gallery publication remains separate.'
    when 'application' then 'Accept this applicant into your team or remove the application.' when 'invite' then 'Join this team or decline the invitation.'
    else 'Review completed work; verify it or use existing task status controls.' end as effect,
   'dashboard.html#workspaces/'||r.project||case when r.kind in ('proposal','launch') then '/review' when r.kind='application' then '/team/'||r.member when r.kind='task_review' then '/task/'||r.task else '' end as href
  from project_requests r left join public.bs_members m on m.id=r.requester
  union all
  select md5('studio:'||a.id||':'||a.revision),a.changed,'Operator asset review','Designated operator',
   a.kind||' draft '||left(a.id::text,8)||' · revision '||a.revision,
   'Review this exact draft, rights and age suitability. Approval permits the operator to publish; it does not publish automatically.',
   'control-center.html#studio/'||a.id||'/'||a.revision
  from bs_private.control_assets a join bs_private.control_operator o on o.member=a.owner and o.active and o.epoch=a.epoch
  where bs_private.control_fresh_mfa() and a.status='review' and a.owner<>who
  union all
  select md5('code:'||c.id),c.created,'Stormbound AI code candidate','You · Talia AI proposal',
   'main.py · base revision '||c.base_revision,
   'Review full exact before/after. Explicit approval saves one new code revision; code is never executed.',
   'dashboard.html#workspaces/'||c.project||'/code/'||c.id
  from bs_private.code_candidates c
  where c.author=who and c.state='ready' and c.expires>now() and bs_private.code_candidate_editor(c.project,who)
   and bs_private.enabled('workspaces') and bs_private.enabled('project')
   and c.base_revision=(select max(v.revision) from bs_private.project_code_versions v where v.project=c.project)
   and exists(select from bs_private.project_ai_consent s where s.project=c.project and s.member=who and s.policy='stormbound-ai-v1' and s.accepted)
   and exists(select from bs_private.project_ai_posts a where a.id=c.id and a.published and a.question is not null)
 ), items as (
  select p.*,exists(select from bs_private.quick_approval_receipts r where r.recipient=who and r.event_key=p.key) as presented
  from pending p
 ) select jsonb_build_object('enabled',true,'pending',(select count(*) from items),'mfa_required',not coalesce(bs_private.control_fresh_mfa(),false),
  'items',coalesce((select jsonb_agg(x order by x.stamp) from (select * from items order by stamp limit 100)x),'[]')) into result;
 return result;
end $$;
create function public.bs_quick_approvals(action text,p jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare queue jsonb;claimed text;
begin
 queue:=bs_private.quick_approval_queue(auth.uid());
 if action='list' then return queue;end if;
 if action is distinct from 'claim' or jsonb_typeof(p) is distinct from 'object' or exists(select from jsonb_object_keys(p) k where k<>'key') then raise exception 'QA_DENIED';end if;
 if not coalesce((queue->>'enabled')::boolean,false) or not exists(select from jsonb_array_elements(queue->'items') x where x->>'key'=p->>'key') then raise exception 'QA_STALE';end if;
 insert into bs_private.quick_approval_receipts(recipient,event_key) values(auth.uid(),p->>'key') on conflict do nothing returning event_key into claimed;
 return jsonb_build_object('claimed',claimed is not null);
end $$;
revoke all on function bs_private.quick_approval_queue(uuid) from public,anon,authenticated,service_role;
revoke all on function public.bs_quick_approvals(text,jsonb) from public,anon,service_role;
grant execute on function public.bs_quick_approvals(text,jsonb) to authenticated;
-- Extend the small reviewed navigation catalogue, not AI capabilities or provider settings.
do $catalog$
declare src text:=pg_get_functiondef('bs_private.ai_navigation(uuid,text,uuid)'::regprocedure);
begin
 if position('navigation-v1-20261229' in src)=0 then raise exception 'Navigation catalogue contract changed';end if;
 src:=replace(src,'navigation-v1-20261229','navigation-v2-20261229');
 src:=replace(src,'Bell alerts deep-link to requested actions. No automatic approvals.','Quick Approvals appear across signed-in pages when Notifications are enabled. Later retains the item in Notifications; open its exact review before deciding. No automatic approvals.');
 execute src;
end $catalog$;
