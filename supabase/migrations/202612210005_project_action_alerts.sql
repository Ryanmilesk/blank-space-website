-- Extend the existing private inbox. Existing proposal deliveries retain their keys.
alter table bs_private.proposal_alerts drop constraint proposal_alerts_pkey,
 add column event_key text not null default 'proposal',
 add column kind text not null default 'proposal' check(kind in ('proposal','launch','application','invite','team','assignment','unassigned','task_review')),
 add column task uuid references bs_private.work on delete cascade,
 add column member uuid references public.bs_members on delete cascade,
 add primary key(recipient,project,event_key);

create function bs_private.project_delivery(who uuid,pid uuid,category text,event_id text,work_id uuid default null,person uuid default null)
returns void language sql security definer set search_path='' as $$
 insert into bs_private.proposal_alerts(recipient,project,kind,event_key,task,member)
 select who,p.id,category,event_id,work_id,person from bs_private.projects p
 where p.id=pid and bs_private.builder_ok(who)
 and bs_private.enabled('workspaces') and bs_private.enabled('project')
 and not exists(select from bs_private.blocks b where
   (b.owner=who and b.target=p.lead) or (b.target=who and b.owner=p.lead))
 on conflict do nothing
$$;
revoke all on function bs_private.project_delivery(uuid,uuid,text,text,uuid,uuid) from public,anon,authenticated;

create or replace function bs_private.alert_reviewers() returns trigger
language plpgsql security definer set search_path='' as $$
declare reviewer uuid; category text; event_id text;
begin
 if new.phase not in ('Review','Launch review') or (tg_op='UPDATE' and old.phase=new.phase) then return null; end if;
 category:=case when new.phase='Review' then 'proposal' else 'launch' end;
 event_id:=case when category='proposal' then 'proposal' else gen_random_uuid()::text end;
 for reviewer in select id from bs_private.admins loop
  perform bs_private.project_delivery(reviewer,new.id,category,event_id);
 end loop;
 return null;
end $$;

create function bs_private.project_member_events() returns trigger
language plpgsql security definer set search_path='' as $$
declare lead_id uuid; category text; recipient_id uuid; event_id text:=gen_random_uuid()::text;
begin
 if tg_op='UPDATE' and old.status=new.status then return null; end if;
 select lead into lead_id from bs_private.projects where id=new.project and phase not in ('Review','Declined','Archived');
 if lead_id is null then return null; end if;
 if new.status='Applied' then recipient_id:=lead_id; category:='application';
 elsif new.status='Invited' then recipient_id:=new.member; category:='invite';
 elsif new.status='Joined' and new.member<>lead_id then recipient_id:=new.member; category:='team';
 else return null; end if;
 perform bs_private.project_delivery(recipient_id,new.project,category,event_id,null,new.member);
 return null;
end $$;
create trigger project_member_alert after insert or update on bs_private.team
 for each row execute function bs_private.project_member_events();
revoke all on function bs_private.project_member_events() from public,anon,authenticated;

create function bs_private.project_task_events() returns trigger
language plpgsql security definer set search_path='' as $$
declare lead_id uuid; event_id text:=gen_random_uuid()::text;
begin
 if new.kind<>'Task' then return null; end if;
 if (tg_op='INSERT' or old.assigned is distinct from new.assigned) then
  if new.assigned is not null then
   perform bs_private.project_delivery(new.assigned,new.project,'assignment',event_id,new.id);
  end if;
  if tg_op='UPDATE' and old.assigned is not null then
   perform bs_private.project_delivery(old.assigned,new.project,'unassigned',event_id,new.id);
  end if;
 end if;
 if new.state='Done' and new.reviewer is null and (tg_op='INSERT' or old.state<>'Done') then
  select lead into lead_id from bs_private.projects where id=new.project and lead<>new.assigned;
  if lead_id is not null then perform bs_private.project_delivery(lead_id,new.project,'task_review',event_id||'-review',new.id); end if;
 end if;
 return null;
end $$;
create trigger project_task_alert after insert or update on bs_private.work
 for each row execute function bs_private.project_task_events();
revoke all on function bs_private.project_task_events() from public,anon,authenticated;

create or replace function bs_private.proposal_notices() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'message',case a.kind when 'proposal' then 'Project proposal ready for review'
   when 'launch' then 'Project launch ready for review' when 'application' then 'Project application awaiting review'
   when 'invite' then 'You have a project invitation' when 'team' then 'You joined a project team'
   when 'assignment' then 'You have a task assignment' when 'unassigned' then 'A task assignment changed'
   when 'task_review' then 'Completed task awaiting verification' end,
  'stamp',a.stamp,'label',case when a.kind in ('proposal','launch','application','task_review') then 'Review action' else 'Open project action' end,
  'href','#workspaces/'||p.id||case
    when a.task is not null then '/task/'||a.task
    when a.kind='application' then '/team/'||a.member else '' end) order by a.stamp desc),'[]')
 from bs_private.proposal_alerts a join bs_private.projects p on p.id=a.project
 left join bs_private.work w on w.id=a.task and w.project=p.id
 where a.recipient=auth.uid() and bs_private.builder_ok(auth.uid())
 and bs_private.enabled('workspaces') and bs_private.enabled('project')
 and bs_private.team_clear(p.id,auth.uid())
 and exists(select from public.bs_members m where m.id=p.lead and not m.suspended)
 and exists(select from bs_private.preferences where id=auth.uid() and alerts)
 and case
  when a.kind='proposal' then public.bs_is_admin() and p.phase='Review'
  when a.kind='launch' then public.bs_is_admin() and p.phase='Launch review'
  when a.kind='application' then p.lead=auth.uid() and p.phase not in ('Review','Declined','Archived') and
   exists(select from bs_private.team t where t.project=p.id and t.member=a.member and t.status='Applied' and bs_private.allowed(t.member))
  when a.kind='invite' then p.phase not in ('Review','Declined','Archived') and p.recruitment<>'Closed' and
   exists(select from bs_private.team t where t.project=p.id and t.member=auth.uid() and t.status='Invited')
  else p.phase not in ('Review','Declined') and exists(select from bs_private.team t where t.project=p.id and t.member=auth.uid() and t.status='Joined')
   and (a.task is null or w.id is not null and bs_private.allowed(w.author))
   and case when a.kind='assignment' then w.assigned=auth.uid()
    when a.kind='task_review' then p.lead=auth.uid() and w.state='Done' and w.reviewer is null
     and w.assigned is not null and w.assigned<>auth.uid()
    else true end
 end
$$;

create function public.bs_my_projects() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name) order by p.name),'[]')
 from bs_private.projects p join bs_private.team t on t.project=p.id
 join public.bs_members m on m.id=p.lead
 where t.member=auth.uid() and t.status='Joined' and bs_private.builder_ok(auth.uid())
 and bs_private.enabled('workspaces') and bs_private.enabled('project')
 and p.phase not in ('Review','Declined') and not m.suspended and bs_private.team_clear(p.id,auth.uid())
$$;
revoke all on function public.bs_my_projects() from public,anon;
grant execute on function public.bs_my_projects() to authenticated;
