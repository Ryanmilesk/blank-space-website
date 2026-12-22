-- Existing tasks read as Phase 1 without updating task records or history.
alter table bs_private.work add column plan_phase integer not null default 1 check(plan_phase between 1 and 20);
create table bs_private.plan_phases(
 project uuid references bs_private.projects on delete cascade,
 number integer check(number between 1 and 20),name text not null check(length(trim(name)) between 1 and 80),
 position integer not null check(position between 1 and 20),primary key(project,number)
);
create table bs_private.plan_polls(
 id uuid primary key references bs_private.work on delete cascade,project uuid not null references bs_private.projects on delete cascade,
 options text[] not null check(cardinality(options) between 2 and 6),unique(project,id)
);
create table bs_private.plan_votes(
 project uuid not null,poll uuid not null,member uuid references public.bs_members on delete cascade,
 choice integer not null check(choice between 1 and 6),primary key(poll,member),
 foreign key(project,poll) references bs_private.plan_polls(project,id) on delete cascade
);
alter table bs_private.plan_phases enable row level security;
alter table bs_private.plan_polls enable row level security;
alter table bs_private.plan_votes enable row level security;
revoke all on bs_private.plan_phases,bs_private.plan_polls,bs_private.plan_votes from public,anon,authenticated;
create trigger plan_phase_revision after insert or update on bs_private.plan_phases for each row execute function bs_private.touch_workspace();
create trigger plan_vote_revision after insert or update on bs_private.plan_votes for each row execute function bs_private.touch_workspace();
create function public.bs_project_plan(action text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid();pid uuid:=(p->>'project')::uuid;pr bs_private.projects;manage boolean;
 n integer;pos integer;item uuid:=(p->>'id')::uuid;target uuid:=nullif(p->>'member','')::uuid;
 opts text[];poll_row bs_private.plan_polls;choice_id integer;
begin
 perform bs_private.require_feature('workspaces');perform bs_private.require_feature('project');
 select r.* into pr from bs_private.projects r join public.bs_members m on m.id=r.lead and not m.suspended where r.id=pid for update of r;
 if not found or pr.phase in ('Review','Declined') or not bs_private.builder_ok(me) or not bs_private.team_clear(pid,me)
  or not exists(select from bs_private.team where project=pid and member=me and status='Joined') then raise exception 'Workspace unavailable';end if;
 manage:=pr.lead=me or public.bs_is_admin();
 if action='get' then
  return jsonb_build_object('can_manage',manage and pr.phase<>'Archived','readonly',pr.phase='Archived',
   'phases',(select jsonb_agg(x order by x.position,x.number) from (
     select number,name,position from bs_private.plan_phases where project=pid
     union all select 1,'Phase 1',1 where not exists(select from bs_private.plan_phases where project=pid and number=1))x),
   'polls',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'question',w.title,'options',c.options,
    'mine',(select choice from bs_private.plan_votes where poll=c.id and member=me),
    'counts',array(select (select count(*) from bs_private.plan_votes v join bs_private.team t on t.project=pid and t.member=v.member and t.status='Joined' where v.poll=c.id and v.choice=g) from generate_subscripts(c.options,1) g)) order by w.created desc)
    from bs_private.plan_polls c join bs_private.work w on w.id=c.id where c.project=pid and bs_private.allowed(w.author)),'[]'));
 end if;
 if pr.phase='Archived' then raise exception 'Read-only archive';end if;
 if action='phase' and manage then
  n:=coalesce((p->>'number')::integer,(select greatest(coalesce(max(number),1),1)+1 from bs_private.plan_phases where project=pid));
  pos:=coalesce((p->>'position')::integer,n);
  if n not between 1 and 20 or pos not between 1 and 20 then raise exception 'Use up to 20 phases, ordered 1–20';end if;
  insert into bs_private.plan_phases values(pid,n,trim(p->>'name'),pos)
   on conflict(project,number) do update set name=excluded.name,position=excluded.position;
 elsif action='place' and manage then
  n:=(p->>'number')::integer;
  if n is null or (n<>1 and not exists(select from bs_private.plan_phases where project=pid and number=n)) then raise exception 'Phase unavailable';end if;
  update bs_private.work set plan_phase=n where id=item and project=pid and kind='Task';
  if not found then raise exception 'Task unavailable';end if;
 elsif action='assign' and manage then
  if target is not null and not exists(select from bs_private.team where project=pid and member=target and status='Joined' and bs_private.builder_ok(member)) then raise exception 'Joined member required';end if;
  update bs_private.work set assigned=target where id=item and project=pid and kind='Task' and state<>'Done' and reviewer is null;
  if not found then raise exception 'Task unavailable';end if;
 elsif action='poll' then
  select array_agg(trim(value)) into opts from jsonb_array_elements_text(p->'options');
  if cardinality(opts) not between 2 and 6 or opts is null or exists(select from unnest(opts) v where length(v) not between 1 and 80)
   or (select count(distinct lower(v)) from unnest(opts) v)<>cardinality(opts) then raise exception 'Choose 2–6 different options, up to 80 characters each';end if;
  if (select count(*) from bs_private.work where project=pid)>=500 then raise exception 'Workspace limit reached';end if;
  perform bs_private.rate_limit('workspace post','4 seconds');
  insert into bs_private.work(project,author,kind,title,body) values(pid,me,'Discussion',trim(p->>'question'),'') returning id into item;
  insert into bs_private.plan_polls values(item,pid,opts);
 elsif action='vote' then
  select c.* into poll_row from bs_private.plan_polls c join bs_private.work w on w.id=c.id where c.id=item and c.project=pid and bs_private.allowed(w.author);
  choice_id:=(p->>'choice')::integer;
  if not found or choice_id is null or choice_id not between 1 and cardinality(poll_row.options) then raise exception 'Poll or option unavailable';end if;
  if exists(select from bs_private.plan_votes where poll=item and member=me and choice=choice_id) then return 'true';end if;
  perform bs_private.rate_limit('project decision vote','2 seconds');
  insert into bs_private.plan_votes values(pid,item,me,choice_id) on conflict(poll,member) do update set choice=excluded.choice where bs_private.plan_votes.choice<>excluded.choice;
 else raise exception 'Action denied';end if;
 perform bs_private.audit_event('project plan '||action,pid::text,jsonb_build_object('item',item));
 return 'true';
end $$;
revoke all on function public.bs_project_plan(text,jsonb) from public,anon;
grant execute on function public.bs_project_plan(text,jsonb) to authenticated;
