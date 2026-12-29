-- Existing deployed RPC contract, read-only source snapshot; synthetic fixtures only.
CREATE OR REPLACE FUNCTION public.bs_collab(action text, p jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 me uuid:=auth.uid(); admin boolean:=public.bs_is_admin(); pid uuid:=(p->>'project')::uuid;
 target uuid:=nullif(p->>'member','')::uuid; item uuid:=(p->>'id')::uuid;
 pr bs_private.projects; task bs_private.work; mine text; lead_ok boolean; next_state text:=p->>'status';
 eligible boolean; src public.bs_posts;
begin
 if action is null or not bs_private.active_member() then raise exception 'Sign in and verify your account.'; end if;
 perform bs_private.require_feature('project');
 perform bs_private.require_feature('workspaces');
 if action='ideas' then
  perform bs_private.require_feature('idea');
  return coalesce((select jsonb_object_agg(post,status) from bs_private.ideas where bs_private.visible_post(post)),'{}');
 end if;
 if action='review_idea' and admin and bs_private.can_publish() then
  perform bs_private.require_feature('idea');
  if next_state='Converted' or not exists(select from public.bs_posts where id=item and kind='idea' and parent_id is null and not removed and not restricted and bs_private.visible_post(id))
   then raise exception 'Unavailable idea'; end if;
  insert into bs_private.ideas values(item,next_state) on conflict(post) do update set status=excluded.status where bs_private.ideas.status<>'Converted';
  if not found then raise exception 'Already converted'; end if;
  perform bs_private.audit_event('review idea',item::text,jsonb_build_object('status',next_state));
  return 'true';
 end if;
 if action='unlist' then
  update bs_private.builders set listed=false where member=me;
  return 'true';
 end if;
 if not bs_private.builder_ok(me) then
  if action='directory' then return '{"restricted":true}'; end if;
  raise exception 'Workspace unavailable for this account.';
 end if;
 select admin or exists(select from bs_private.builders where member=me and approved) into eligible;
 if action='directory' then
  return jsonb_build_object('eligible',eligible,'admin',admin,'me',me,
   'preferences',(select to_jsonb(b)-'member' from bs_private.builders b where member=me),
   'approvals',case when admin then (select jsonb_agg(m.username) from bs_private.builders b join public.bs_members m on m.id=b.member where b.approved) end,
   'projects',coalesce((select jsonb_agg(x order by x.created desc) from (
    select not bs_private.team_clear(r.id,me) as blocked,r.id,
     case when bs_private.allowed(r.lead) then r.name else 'Blocked project' end as name,
     case when bs_private.allowed(r.lead) then r.summary end as summary,r.department,
     case when bs_private.allowed(r.lead) then r.needs end as needs,
     case when bs_private.allowed(r.lead) then r.commitment end as commitment,r.beginner,r.recruitment,r.phase,r.created,r.published_at,
     case when m.discoverable and bs_private.allowed(r.lead) then r.lead end as contact,r.lead=me as owner,case when m.discoverable and bs_private.allowed(r.lead) then m.username end as leader,
     t.status,t.job,
     case when t.status='Joined' and bs_private.team_clear(r.id,me) then (select count(*) from bs_private.work w where w.project=r.id and w.kind='Task' and w.assigned=me and w.state<>'Done') end pending
    from bs_private.projects r join public.bs_members m on m.id=r.lead
    left join bs_private.team t on t.project=r.id and t.member=me
    where not m.suspended and (bs_private.team_clear(r.id,me) or t.status='Joined')
    and (admin or r.lead=me or t.status='Joined' or r.phase not in ('Review','Declined','Archived') and (t.status='Invited' or r.recruitment<>'Invitation only' and t.status is distinct from 'Removed'))
    order by r.created desc limit 200) x),'[]'));
 end if;
 if action='record' then
  return coalesce((select jsonb_agg(x) from (
   select r.name,w.title,w.completed from bs_private.work w join bs_private.projects r on r.id=w.project
   join bs_private.team t on t.project=r.id and t.member=me and t.status='Joined'
   where w.assigned=me and w.reviewer is not null and w.state='Done' and bs_private.team_clear(r.id,me)
   order by w.completed desc limit 50)x),'[]');
 end if;
 if action='talent' then
  return coalesce((select jsonb_agg(x) from (
   select m.id,m.username,b.skills,b.learning,b.availability,m.primary_space
   from bs_private.builders b join public.bs_members m on m.id=b.member
   where b.listed and m.discoverable and m.id<>me and bs_private.builder_ok(m.id) and bs_private.allowed(m.id)
    and position(lower(left(coalesce(p->>'search',''),100)) in lower(concat_ws(' ',b.skills,b.learning,b.availability,m.primary_space)))>0
   order by (m.primary_space=any((select spaces from public.bs_members where id=me)::text[])) desc,m.username limit 30
  )x),'[]');
 end if;
 if action='preferences' then
  if (p->>'listed')::boolean and not exists(select from public.bs_members where id=me and discoverable) then raise exception 'Make your profile discoverable first.'; end if;
  insert into bs_private.builders(member,listed,skills,learning,availability) values(me,coalesce((p->>'listed')::boolean,false),p->>'skills',p->>'learning',p->>'availability')
  on conflict(member) do update set listed=excluded.listed,skills=excluded.skills,learning=excluded.learning,availability=excluded.availability;
  return 'true';
 end if;
 if action in ('clearance','invite') then
  select id into target from public.bs_members where username=lower(trim(leading '@' from p->>'username')) and ((action='clearance' and admin) or discoverable);
  if target is null or not bs_private.builder_ok(target) or not bs_private.allowed(target) then raise exception 'Member unavailable'; end if;
 end if;
 if action='clearance' and admin then
  insert into bs_private.builders(member,approved) values(target,(p->>'approved')::boolean)
  on conflict(member) do update set approved=excluded.approved;
  perform bs_private.audit_event('proposal eligibility',target::text,jsonb_build_object('approved',p->>'approved'));
  return 'true';
 end if;
 if action='propose' and eligible then
  perform bs_private.rate_limit('proposal','1 minute');
  if item is not null then
   perform bs_private.require_feature('idea');
   select * into src from public.bs_posts where id=item and kind='idea' and not restricted and not removed
     and (author=me or admin) and not directed and bs_private.visible_post(id);
   if not found or not exists(select from bs_private.ideas where post=item and status='Approved') then raise exception 'Choose an approved idea.'; end if;
  end if;
  insert into bs_private.projects(idea,lead,name,summary,department,needs,commitment,beginner,recruitment)
   values(item,me,trim(p->>'name'),trim(p->>'summary'),p->>'department',p->>'needs',p->>'commitment',coalesce((p->>'beginner')::boolean,false),p->>'recruitment') returning id into pid;
  insert into bs_private.team values(pid,me,'Joined','Project lead');
  perform bs_private.audit_event('proposal',pid::text,'{}');
  return to_jsonb(pid);
 end if;
 select * into pr from bs_private.projects where id=pid for update;
 if not found or (not bs_private.team_clear(pid,me) and
    not (action='leave' or (action='conflicts' and pr.lead=me) or (action='remove' and pr.lead=me and not bs_private.allowed(target)))) then raise exception 'Project unavailable'; end if;
 lead_ok:=coalesce(pr.lead=me,false);
 select status into mine from bs_private.team where project=pid and member=me;
 if action='showcase' and admin and pr.phase in ('Published','Maintenance') then
  perform bs_private.rate_limit('launch artwork','5 seconds');
  update bs_private.projects set public_summary=nullif(trim(p->>'summary'),''),cover=p->>'cover',
    published_at=case when nullif(trim(p->>'summary'),'') is not null then now() end where id=pid;
  perform bs_private.audit_event('project showcase',pid::text,jsonb_build_object('visible',nullif(trim(p->>'summary'),'') is not null));
  return 'true';
 end if;
 if action='phase' and (admin or lead_ok) then
  if not (admin and ((pr.phase='Review' and next_state in ('Team formation','Declined')) or
    (pr.phase='Launch review' and next_state in ('Published','Testing')) or (pr.phase='Archived' and next_state='Planning') or next_state='Archived')
    or lead_ok and (pr.phase,next_state) in (('Team formation','Planning'),('Planning','Development'),('Development','Testing'),('Testing','Launch review'),('Published','Maintenance')))
   then raise exception 'Invalid transition'; end if;
  if next_state='Team formation' and pr.idea is not null then
   update bs_private.ideas set status='Converted' where post=pr.idea and status='Approved';
   if not found then raise exception 'Idea approval required'; end if;
  end if;
  update bs_private.projects set phase=next_state,published_at=case when next_state='Archived' then null else published_at end where id=pid;
  perform bs_private.audit_event('project phase',pid::text,jsonb_build_object('status',next_state));
  return 'true';
 end if;
 if pr.phase in ('Review','Declined') then raise exception 'Approval required'; end if;
 if action='conflicts' and lead_ok then
  return coalesce((select jsonb_agg(t.member) from bs_private.team t where t.project=pid and t.status='Joined' and not bs_private.allowed(t.member)),'[]');
 elsif action='leave' and mine in ('Joined','Applied','Invited') and not lead_ok then
  delete from bs_private.team where project=pid and member=me;
  update bs_private.work set assigned=null where project=pid and assigned=me and state<>'Done';
 elsif action='join' and pr.phase<>'Archived' and bs_private.builder_ok(pr.lead) and
  ((mine='Invited' and pr.recruitment<>'Closed') or (mine is null and pr.recruitment in ('Open','Apply'))) then
  perform bs_private.rate_limit('join project','5 seconds');
  insert into bs_private.team(project,member,status) values(pid,me,case when pr.recruitment='Apply' then 'Applied' else 'Joined' end)
    on conflict(project,member) do update set status='Joined';
 elsif mine is distinct from 'Joined' then raise exception 'Team access required';
 elsif action='open' then
  return jsonb_build_object('repo',pr.repo,
   'team',(select jsonb_agg(jsonb_build_object('member',t.member,'name',case when m.discoverable or m.id=me then m.username else 'Private member' end,'job',t.job,'status',t.status))
    from bs_private.team t join public.bs_members m on m.id=t.member where t.project=pid and (t.status='Joined' or lead_ok and t.status in ('Applied','Invited')) and bs_private.allowed(t.member)),
   'work',coalesce((select jsonb_agg(w order by w.created desc) from bs_private.work w where w.project=pid and bs_private.allowed(w.author)),'[]'));
 elsif pr.phase='Archived' then raise exception 'Read-only archive';
 elsif action='settings' and lead_ok then
  update bs_private.projects set repo=nullif(trim(p->>'repo'),''), recruitment=p->>'recruitment' where id=pid;
 elsif action='invite' and lead_ok and pr.recruitment<>'Closed' and target<>me and bs_private.team_clear(pid,target) then
  perform bs_private.rate_limit('project invite','30 seconds');
  insert into bs_private.team(project,member,status) values(pid,target,'Invited');
 elsif action in ('approve','remove','role') and lead_ok and target<>me then
  if action='approve' and pr.recruitment='Apply' and bs_private.builder_ok(target) and bs_private.team_clear(pid,target) then
   update bs_private.team set status='Joined' where project=pid and member=target and status='Applied';
  elsif action='remove' then
   update bs_private.team set status='Removed' where project=pid and member=target and status<>'Removed';
  elsif action='role' then
   update bs_private.team set job=p->>'job' where project=pid and member=target and status='Joined';
  else raise exception 'Member unavailable'; end if;
  if not found then raise exception 'No matching team member'; end if;
  if action='remove' then update bs_private.work set assigned=null where project=pid and assigned=target and state<>'Done'; end if;
 elsif action='add' then
  if length(p->>'body')>12000 or octet_length(p->>'body')>12000 then raise exception 'Keep text under 12 KB.'; end if;
  perform bs_private.rate_limit('workspace post','4 seconds');
  if (select count(*)>=500 or coalesce(sum(octet_length(body)),0)+coalesce(octet_length(p->>'body'),0)>512000 from bs_private.work where project=pid) then raise exception 'Workspace limit reached'; end if;
  if target is not null and (not lead_ok or not exists(select from bs_private.team where project=pid and member=target and status='Joined')) then raise exception 'Invalid assignment'; end if;
  insert into bs_private.work(project,author,kind,title,body,due,priority,assigned)
   values(pid,me,p->>'kind',p->>'title',coalesce(p->>'body',''),nullif(p->>'due','')::date,coalesce(p->>'priority','Normal'),target) returning id into item;
 elsif action='delete' and (lead_ok or exists(select from bs_private.work where id=item and project=pid and author=me)) then
  delete from bs_private.work where project=pid and id=item and kind<>'Task';
  if not found then raise exception 'Item unavailable'; end if;
 elsif action in ('claim','assign','move','verify') then
  select * into task from bs_private.work where project=pid and id=item and kind='Task' for update;
  if not found or task.reviewer is not null then raise exception 'Task unavailable'; end if;
  if action='claim' and task.assigned is null and task.state<>'Done' then
   update bs_private.work set assigned=me where id=item;
  elsif action='assign' and lead_ok and task.state<>'Done' and (target is null or exists(select from bs_private.team where project=pid and member=target and status='Joined')) then
   update bs_private.work set assigned=target where id=item;
  elsif action='move' and task.assigned is not null and (lead_ok or task.assigned=me) then
   update bs_private.work set state=next_state,completed=case when next_state='Done' then now() end where id=item;
  elsif action='verify' and lead_ok and task.assigned<>me and task.state='Done' then
   update bs_private.work set reviewer=me where id=item;
  else raise exception 'Task action denied'; end if;
 else raise exception 'Action unavailable'; end if;
 perform bs_private.audit_event('workspace '||action,pid::text,jsonb_build_object('target',target,'item',item,'actor',me));
 return 'true';
end $function$
;
